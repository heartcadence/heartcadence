import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addTags, readTags, tagsFromSearch } from '../../src/data/bookingTags.ts';

test('only the five campaign fields are read, and click ids and other names are ignored', () => {
  const got = tagsFromSearch('?utm_source=newsletter&utm_medium=email&utm_campaign=cx-2026.12&utm_term=a_b&utm_content=v2&gclid=abc&fbclid=def&email=x&from=cx');
  assert.deepEqual(got, { utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'cx-2026.12', utm_term: 'a_b', utm_content: 'v2' });
});

test('the planned outreach links keep all four of their tags', () => {
  for (const [campaign, content] of [['cx-sounding-board', 'a'], ['cx-sounding-board', 'b'], ['it-pqc', 'a'], ['it-pqc', 'b']]) {
    const got = tagsFromSearch(`?utm_source=email&utm_medium=outreach&utm_campaign=${campaign}&utm_content=${content}`);
    assert.deepEqual(got, { utm_source: 'email', utm_medium: 'outreach', utm_campaign: campaign, utm_content: content });
  }
});

test('a value that is not a short plain label is dropped', () => {
  for (const bad of ['', '   ', 'x@example.invalid', '<b>', 'a/b', 'a=b', 'line\r\nBcc: x', 'a'.repeat(101), '4165550123', '416-555-0123', '+1 416 555 0123']) {
    assert.deepEqual(readTags({ utm_content: bad }), {}, JSON.stringify(bad));
  }
  for (const fine of ['send-20261213', '2026-12-13 v2', 'Spring Sale', 'email:v2,b', 'a~b+c', 'email_2026_12_13_09_00', 'send-2026-12-13-0930', '2026-12-13 09:30']) assert.deepEqual(readTags({ utm_content: fine }), { utm_content: fine }, fine);
  assert.deepEqual(tagsFromSearch('?utm_content=first&utm_content=second'), { utm_content: 'first' }, 'the first value, as analytics reads it');
  assert.deepEqual(tagsFromSearch('?utm_campaign=Spring+Sale'), { utm_campaign: 'Spring Sale' }, 'a plus in the address reads as a space, as analytics reads it');
  for (const odd of [null, 'utm_source=x', 42, ['x'], { utm_source: ['x'] }, { utm_source: 7 }, Object.create({ utm_source: 'inherited' })]) assert.deepEqual(readTags(odd), {});
});

test('tags are added to links to the booking page only, and a value already in the link wins', () => {
  const tags = { utm_source: 'newsletter', utm_content: 'v2' };
  assert.equal(addTags('/book-a-call/?from=post-quantum', tags), '/book-a-call/?from=post-quantum&utm_source=newsletter&utm_content=v2');
  assert.equal(addTags('/book-a-call/?utm_source=ads#top', tags), '/book-a-call/?utm_source=ads&utm_content=v2#top');
  for (const other of ['https://calendar.app.google/x', '/services/', '#top']) assert.equal(addTags(other, tags), other);
  assert.equal(addTags('/book-a-call/?from=cx', {}), '/book-a-call/?from=cx');
});

test('the page and the server use the same rule, and every page copies tags onto its booking links only when booking is on', () => {
  const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const page = read('src/scripts/booking.ts');
  assert.match(page, /const utm = tagsFromSearch\(location\.search\);/);
  assert.match(page, /answers: tagged \? \{\} : S\.answers, from, utm,/);
  assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(page + read('src/components/booking/CampaignTags.astro')), 'nothing is stored in the browser');
  assert.match(read('functions/_lib/booking/validate.ts'), /const utm = readTags\(body\.utm\);/);
  assert.match(read('src/layouts/Base.astro'), /import\.meta\.env\.PUBLIC_FEATURE_BOOKING === 'true' \? \(await import\('\.\.\/components\/booking\/CampaignTags\.astro'\)\)/);
});
