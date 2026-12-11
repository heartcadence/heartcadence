// Checks the content files themselves (src/content/blog and src/content/landing), drafts included.
// Run any time, no build needed:  node scripts/check-content-source.mjs [content-folder]
// It complements scripts/check-content.mjs, which reads the BUILT pages and so never sees a draft.
// A draft with an em dash would pass that check and then go live the moment someone turns draft off,
// so this one reads the Markdown files directly. It changes nothing. It uses the "yaml" package that Astro installs.
// The rules are written for people in docs/content-rules.md and as code in scripts/content-rules.mjs (shared with
// check-content.mjs). Run with no argument, this script also checks that the documents and the content schemas agree
// with that file, and fails if a number or banned word has drifted.
//
// FAILS (exit 1): file name not small letters and hyphens; no front matter; em dash; exclamation mark (except
// Markdown image syntax); the words unlock, seamless, leverage, empower; a level 1 heading in a post body;
// placeholder text (Placeholder, TODO, [CONFIRM], lorem ipsum) in a post that is not a draft or in any landing page
// (landing pages have no draft state: a file is a page); a published post with no link to a service or booking page;
// a landing page whose text holds a link or Markdown (the text is shown as plain text).
// WARNS (does not fail), for a reviewer: pricing wording, guarantees, superlatives, testimonials, "free consultation"
// wording; a post with no outside source link, no headings, no question headings, or under 150 words; a landing page
// that is indexable, uses the standard layout, sends the button off this site, is long, or has a booking button that
// does not say "promotional free call".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { LIMITS, BANNED_WORDS, BANNED_STEMS, BANNED_RE, EM_DASH, EXCLAMATION_IN_FILE, FILE_NAME, PLACEHOLDER, SERVICE_LINK_SOURCE, OUTSIDE_LINK_SOURCE, PROMOTIONAL_CALL, PROMO_LABEL, REVIEW } from './content-rules.mjs';

const root = path.resolve(process.argv[2] ?? 'src/content');
const problems = [];
const warnings = [];
const fail = (file, message) => problems.push(`${file}: ${message}`);
const warn = (file, message) => warnings.push(`${file}: ${message}`);

const words = (text) => (text.match(/\S+/g) ?? []).length;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

let checked = 0;
for (const collection of ['blog', 'landing']) {
  const dir = path.join(root, collection);
  for (const file of walk(dir)) {
    const rel = `${collection}/${path.relative(dir, file).replace(/\\/g, '/')}`;
    const base = path.basename(file);
    if (base.startsWith('.')) continue; // .gitkeep and similar
    checked++;
    if (path.dirname(file) !== dir) fail(rel, 'content files sit directly in the folder, not in a sub-folder');
    if (!FILE_NAME.test(base)) fail(rel, 'the file name becomes the page address: use small letters, numbers and single hyphens, ending in .md');
    const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) {
      fail(rel, 'no front matter (the block between two --- lines at the top)');
      continue;
    }
    const [, front, body] = match;
    let data = {};
    try {
      data = YAML.parse(front) ?? {};
    } catch {
      fail(rel, 'the front matter is not valid YAML');
    }
    const draft = data.draft === true;
    if (collection === 'blog' && typeof data.draft !== 'boolean') fail(rel, 'draft must be true or false');

    if (EM_DASH.test(text)) fail(rel, 'contains an em dash');
    if (EXCLAMATION_IN_FILE.test(text)) fail(rel, 'contains an exclamation mark');
    const banned = text.match(BANNED_RE);
    if (banned) fail(rel, `contains the word "${banned[0]}"`);

    const published = collection === 'landing' || !draft;
    if (published && PLACEHOLDER.test(text)) fail(rel, `${collection === 'landing' ? 'a landing page is live as soon as the file exists, and' : 'a post with draft: false'} still contains placeholder text`);
    for (const [re, message] of REVIEW) {
      const hit = text.match(re);
      if (hit) warn(rel, `"${hit[0].trim()}": ${message}`);
    }

    if (collection === 'blog') {
      // A level 1 heading in the body gives the page two h1 elements (the title is already the h1).
      let inFence = false;
      const headings = [];
      for (const line of body.split('\n')) {
        if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
        else if (!inFence && /^#\s/.test(line)) fail(rel, 'a level 1 heading (# ...) in the body: start headings at level 2 (##)');
        else if (!inFence && /^##+\s/.test(line)) headings.push(line.replace(/^#+\s*/, '').trim());
      }
      if (!SERVICE_LINK_SOURCE.test(body)) (draft ? warn : fail)(rel, 'no link to a service, government, how-we-work or booking page (internal link)');
      if (!OUTSIDE_LINK_SOURCE.test(body)) warn(rel, 'no link to an outside source (add one only if the post rests on a real source)');
      if (!headings.length) warn(rel, 'no headings: use short level 2 headings, written as the question a reader would ask');
      else if (!headings.some((h) => h.endsWith('?'))) warn(rel, 'no heading reads as a question');
      if (words(body) < LIMITS.postWordsMin) warn(rel, `only ${words(body)} words: thin content (do not pad, but check the post answers the question fully)`);
    } else {
      // Every piece of visible copy: the sections plus the optional design parts (eyebrow, keyFigure, timeline, checklist, closing).
      const kf = data.keyFigure ?? {};
      const tl = data.timeline ?? {};
      const cl = data.checklist ?? {};
      const cz = data.closing ?? {};
      const extra = [
        data.eyebrow, data.ctaNote, kf.label, kf.figure, kf.text, kf.footnote,
        tl.heading, ...(tl.steps ?? []).flatMap((s) => [s?.figure, s?.text]), tl.source,
        cl.heading, ...(cl.items ?? []), cz.heading, cz.body, cz.note,
      ].filter((t) => typeof t === 'string');
      const copy = [...(data.sections ?? []).map((s) => `${s?.heading ?? ''} ${s?.body ?? ''}`), ...extra].join(' ');
      if (/\]\(|https?:\/\/|<\w+[^>]*>|\*\*|^#{1,6}\s/m.test([...(data.sections ?? []).map((s) => s?.body ?? ''), ...extra].join('\n'))) fail(rel, 'landing text is shown as plain text: no links, HTML or Markdown in a section (the one button is the only link)');
      if (data.noindex === false) warn(rel, 'noindex is off: this ad page can appear in search results and is listed in the sitemap. Only on purpose, with the owner\'s agreement');
      if (data.variant === 'standard') warn(rel, 'standard layout keeps the full menu, which competes with the one button. Use focused unless there is a reason');
      if (typeof data.ctaHref === 'string' && /^https:/.test(data.ctaHref)) warn(rel, 'the button leaves this site, so the booking and its tracking are not on our pages');
      if (words(copy) > LIMITS.landingWords) warn(rel, `${words(copy)} words of copy: keep an ad page short (about ${LIMITS.landingWords} words or fewer)`);
      const toBooking = data.ctaHref === undefined || /^\/book-a-call\/?(\?.*)?$/.test(String(data.ctaHref));
      if (toBooking && !PROMO_LABEL.test(String(data.ctaLabel ?? ''))) warn(rel, `the button goes to the booking page: say "${PROMOTIONAL_CALL}" in the label (for example "Book a ${PROMOTIONAL_CALL}")`);
    }
  }
}

// Drift check: the documents and the content schemas must say what scripts/content-rules.mjs says.
// Only for the default run (no folder argument), because it reads this repository's own files.
if (process.argv[2] === undefined) {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (rel) => (fs.existsSync(path.join(repo, rel)) ? fs.readFileSync(path.join(repo, rel), 'utf8').replace(/\r\n/g, '\n') : null);
  const range = (r) => `${r.min} to ${r.max}`;
  // True when the text holds the phrase as a whole (not as part of a longer number such as "110 to 70" or "1 to 50").
  const says = (text, phrase) => new RegExp(`(?<![\\d.])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d])`).test(text);
  const sameWords = (found) => found.length === BANNED_WORDS.length && BANNED_WORDS.every((w) => found.includes(w));
  const docs = {
    rules: read('docs/content-rules.md'),
    checklist: read('docs/integrations/content-seo-checklist.md'),
    template: read('.github/PULL_REQUEST_TEMPLATE/content.md'),
    blog: read('src/content-types/blog.ts'),
    landing: read('src/content-types/landing.ts'),
  };
  const names = { rules: 'docs/content-rules.md', checklist: 'docs/integrations/content-seo-checklist.md', template: '.github/PULL_REQUEST_TEMPLATE/content.md', blog: 'src/content-types/blog.ts', landing: 'src/content-types/landing.ts' };
  const lineWith = (key, re) => (docs[key] ?? '').split('\n').find((l) => re.test(l));
  const drift = (key, message) => fail(names[key], `${message} (scripts/content-rules.mjs is the source: change it there, then fix this)`);
  if (BANNED_WORDS.length !== BANNED_STEMS.length || BANNED_WORDS.some((w, i) => !w.startsWith(BANNED_STEMS[i]))) fail('scripts/content-rules.mjs', 'BANNED_WORDS and BANNED_STEMS must list the same words in the same order, each stem the start of its word');
  for (const key of Object.keys(docs)) if (docs[key] === null) drift(key, 'file not found, so its rules cannot be checked');
  if (docs.rules) {
    const voice = lineWith('rules', /^Plain language/) ?? '';
    const listed = [...((voice.match(/Never ([^.]*)\./) ?? [])[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    if (!sameWords(listed)) drift('rules', `the "Never ..." sentence lists ${JSON.stringify(listed)} but the banned words are ${JSON.stringify(BANNED_WORDS)}`);
    if (!voice.includes(PROMOTIONAL_CALL)) drift('rules', `the voice paragraph does not say "${PROMOTIONAL_CALL}"`);
    for (const [field, label] of [['title', 'title'], ['description', 'description'], ['tags', 'tags']]) {
      const row = lineWith('rules', new RegExp(`^\\| \`${label}\` \\|`));
      if (!row || !says(row, range(LIMITS[field]))) drift('rules', `the "${label}" row does not say "${range(LIMITS[field])}"`);
    }
    if (!says(lineWith('rules', /^- \*\*Short and plain/) ?? '', `${LIMITS.landingWords} words`)) drift('rules', `the ad page rule does not say "${LIMITS.landingWords} words"`);
  }
  if (docs.template) {
    const line = lineWith('template', /Voice:/) ?? '';
    const listed = (((line.match(/none of ([^;]*);/) ?? [])[1] ?? '').split(',')).map((w) => w.trim()).filter(Boolean);
    if (!sameWords(listed)) drift('template', `the voice line lists ${JSON.stringify(listed)} but the banned words are ${JSON.stringify(BANNED_WORDS)}`);
    if (!line.includes(PROMOTIONAL_CALL)) drift('template', `the voice line does not say "${PROMOTIONAL_CALL}"`);
  }
  if (docs.checklist) {
    const line = lineWith('checklist', /^- Required fields/) ?? '';
    if (!says(line, `title ${range(LIMITS.title)} characters`)) drift('checklist', `the required fields line does not say "title ${range(LIMITS.title)} characters"`);
    if (!says(line, `description ${range(LIMITS.description)} characters`)) drift('checklist', `the required fields line does not say "description ${range(LIMITS.description)} characters"`);
  }
  for (const key of ['blog', 'landing']) {
    if (!docs[key]) continue;
    const need = [[`title: z.string().trim().min(${LIMITS.title.min}).max(${LIMITS.title.max})`, 'title'], [`description: z.string().trim().min(${LIMITS.description.min}).max(${LIMITS.description.max})`, 'description']];
    if (key === 'blog') need.push([`tags: z.array(kebab).min(${LIMITS.tags.min}).max(${LIMITS.tags.max})`, 'tags']);
    for (const [text, label] of need) if (!docs[key].includes(text)) drift(key, `the ${label} limit is not ${range(LIMITS[label])}: the schema must contain "${text}"`);
  }
}

if (warnings.length) console.log(`check-content-source: ${warnings.length} item(s) for a reviewer, not failures\n- ${warnings.join('\n- ')}`);
if (problems.length) {
  console.error(`check-content-source: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-content-source: OK (${checked} file(s) checked)`);
