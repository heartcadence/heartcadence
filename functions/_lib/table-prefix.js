// Dev sandbox only. The dev copies of several HCI apps share one D1 database, so each app's
// tables and indexes carry a prefix there (kanban_, pipeline_, crm_, scorecards_). The code
// keeps the plain names; this adds the prefix as each statement is prepared.
// With no prefix set (production, local, tests) the database binding is returned untouched.

const TOKEN = /(\s+)|(--[^\n]*)|(\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|("(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\])|([A-Za-z_][A-Za-z0-9_$]*)|([\s\S])/g;

// Words that can follow a table name and are therefore not its alias.
const NOT_ALIAS = new Set(('WHERE JOIN LEFT RIGHT FULL INNER OUTER CROSS NATURAL ON USING GROUP ORDER LIMIT HAVING ' +
  'UNION EXCEPT INTERSECT SET VALUES SELECT WITH WINDOW INDEXED NOT DEFAULT RETURNING WHEN THEN ELSE END').split(' '));

function tokenize(sql) {
  const tokens = [];
  for (const m of sql.matchAll(TOKEN)) {
    const [text, space, line, block, string, quoted, word] = m;
    if (space || line || block) tokens.push({ text, skip: true });
    else if (string) tokens.push({ text, kind: 'string' });
    else if (quoted) tokens.push({ text, kind: 'name', name: text.slice(1, -1) });
    else if (word) tokens.push({ text, kind: 'name', name: word, upper: word.toUpperCase() });
    else tokens.push({ text, kind: 'punct' });
  }
  return tokens;
}

export function prefixSql(sql, prefix) {
  const all = tokenize(sql);
  const t = all.filter((x) => !x.skip);
  const up = (i) => t[i]?.upper ?? '';
  const is = (i, ch) => t[i]?.kind === 'punct' && t[i].text === ch;

  // Names made up by WITH are not tables.
  const made = new Set();
  if (t.some((x) => x.upper === 'WITH')) {
    for (let i = 0; i < t.length; i++) {
      if (t[i].kind !== 'name') continue;
      let j = i + 1;
      if (is(j, '(')) { while (j < t.length && !is(j, ')')) j++; j++; }
      if (up(j) !== 'AS') continue;
      j++;
      if (up(j) === 'NOT') j++;
      if (up(j) === 'MATERIALIZED') j++;
      if (is(j, '(')) made.add(t[i].name.toLowerCase());
    }
  }

  // Tables used without an alias: their name.column references have to change with them.
  const bare = new Set();

  const rename = (i) => {
    const token = t[i];
    token.text = /^["`[]/.test(token.text) ? `"${prefix}${token.name}"` : `${prefix}${token.name}`;
  };

  const tableAt = (i, clause) => {
    const token = t[i];
    if (!token || token.kind !== 'name') return i;
    const lower = token.name.toLowerCase();
    if (lower.startsWith('sqlite_') || lower.startsWith('pragma_') || made.has(lower) || is(i + 1, '.')) return i;
    // json_each(...) and friends are functions, not tables.
    if ((clause === 'FROM' || clause === 'JOIN') && is(i + 1, '(')) return i;
    const aliased = up(i + 1) === 'AS' || (t[i + 1]?.kind === 'name' && !NOT_ALIAS.has(up(i + 1)));
    rename(i);
    if (!aliased) bare.add(lower);
    if (!aliased) return i + 1;
    return up(i + 1) === 'AS' ? i + 3 : i + 2;
  };

  const indexStatement = (i) => {
    // CREATE [UNIQUE] INDEX [IF NOT EXISTS] name ON table
    let j = i + 1;
    while (['IF', 'NOT', 'EXISTS'].includes(up(j))) j++;
    if (t[j]?.kind === 'name') rename(j);
    if (up(j + 1) === 'ON') tableAt(j + 2, 'ON');
  };

  for (let i = 0; i < t.length; i++) {
    const word = up(i);
    if (word === 'FROM') {
      if (up(i - 1) === 'DISTINCT') continue;
      let j = tableAt(i + 1, 'FROM');
      while (is(j, ',') && j > i + 1) j = tableAt(j + 1, 'FROM');
    } else if (word === 'JOIN' || word === 'INTO' || word === 'REFERENCES') {
      tableAt(i + 1, word);
    } else if (word === 'UPDATE') {
      if (up(i - 1) === 'DO' || up(i + 1) === 'SET' || up(i + 1) === 'ON') continue;
      tableAt(up(i + 1) === 'OR' ? i + 3 : i + 1, 'UPDATE');
    } else if (word === 'TABLE') {
      let j = i + 1;
      while (['IF', 'NOT', 'EXISTS'].includes(up(j))) j++;
      tableAt(j, 'TABLE');
    } else if (word === 'TO' && up(i - 1) === 'RENAME') {
      tableAt(i + 1, 'TABLE');
    } else if (word === 'INDEX' && ['CREATE', 'UNIQUE', 'DROP'].includes(up(i - 1))) {
      indexStatement(i);
    } else if (word === 'TRIGGER' && ['CREATE', 'DROP', 'TEMP', 'TEMPORARY'].includes(up(i - 1))) {
      let j = i + 1;
      while (['IF', 'NOT', 'EXISTS'].includes(up(j))) j++;
      if (t[j]?.kind === 'name') rename(j);
      if (up(i - 1) === 'DROP') continue;
      while (j < t.length && up(j) !== 'ON') j++;
      tableAt(j + 1, 'ON');
    }
  }

  // Done last, once every table in the statement is known. SQLite's RETURNING does not accept an alias, so the
  // references are renamed rather than the table aliased back to its plain name.
  for (let i = 0; i < t.length; i++) {
    if (t[i].kind === 'name' && is(i + 1, '.') && !is(i - 1, '.') && bare.has(t[i].name.toLowerCase())) rename(i);
  }

  return all.map((x) => x.text).join('');
}

const cache = new Map();

export function withTablePrefix(db, prefix) {
  if (!db || !prefix) return db;
  if (!/^[a-z]+_$/.test(prefix)) throw new Error('A table prefix is lower-case letters and one underscore');
  const rewrite = (sql) => {
    const key = `${prefix}\n${sql}`;
    let out = cache.get(key);
    if (out === undefined) {
      out = prefixSql(sql, prefix);
      if (cache.size >= 500) cache.clear();
      cache.set(key, out);
    }
    return out;
  };
  return {
    prepare: (sql) => db.prepare(rewrite(sql)),
    batch: (statements) => db.batch(statements),
    exec: (sql) => db.exec(rewrite(sql)),
  };
}
