// Checks the content files themselves (src/content/blog and src/content/landing), drafts included.
// Run any time, no build needed:  node scripts/check-content-source.mjs [content-folder]
// It complements scripts/check-content.mjs, which reads the BUILT pages and so never sees a draft.
// A draft with an em dash would pass that check and then go live the moment someone turns draft off,
// so this one reads the Markdown files directly. It changes nothing. It uses the "yaml" package that Astro installs.
// The rules are written for people in docs/content-rules.md.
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
import YAML from 'yaml';

const root = path.resolve(process.argv[2] ?? 'src/content');
const problems = [];
const warnings = [];
const fail = (file, message) => problems.push(`${file}: ${message}`);
const warn = (file, message) => warnings.push(`${file}: ${message}`);

const FILE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;
const BANNED = /\b(unlock\w*|seamless\w*|leverag\w*|empower\w*)\b/i;
const PLACEHOLDER = /placeholder|\bTODO\b|\[CONFIRM|lorem ipsum/i;
const SERVICE_LINK = /\]\(\/(?:services|government|how-we-work|book-a-call)\b|href="\/(?:services|government|how-we-work|book-a-call)\b/;
const OUTSIDE_LINK = /\]\(https?:\/\/(?!(?:www\.)?heartcadence\.com)|href="https?:\/\/(?!(?:www\.)?heartcadence\.com)/;
// Words that need a person to check them against docs/content-rules.md.
const REVIEW = [
  [/\$\s?\d|\bCAD\s?\d|\b\d[\d,.]*\s?(?:dollars|CAD)\b/i, 'a price or dollar amount: pricing wording needs the owner\'s approval (a figure quoted from a cited source is fine)'],
  [/\b(?:success fee|commission|contingency fee|percent of (?:the )?contract)\b/i, 'success-fee or commission wording needs the owner\'s approval'],
  [/(?<!promotional )\bfree (?:consult\w*|call|session|assessment)\b/i, 'describe the call as a "promotional free call"'],
  [/\b(?:guarantee[sd]?|guaranteed|risk-free|no risk)\b/i, 'a guarantee or no-risk promise: do not promise wins'],
  [/\b(?:we (?:will )?(?:help you )?win|you will win|win more bids|win rate)\b/i, 'a promise of winning bids: do not promise results'],
  [/\b(?:best|number one|#1|leading|top-rated|award-winning)\b/i, 'a superlative: needs a source or removal'],
  [/\b(?:government connections|inside connections|insider access|influence (?:the )?(?:buyer|decision))/i, 'never suggest government connections'],
  [/\b(?:testimonial|clients? (?:say|said)|our clients)\b/i, 'a testimonial or client claim: only with a real, approved source'],
];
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

    if (/—/.test(text)) fail(rel, 'contains an em dash');
    if (/!(?!\[)/.test(text)) fail(rel, 'contains an exclamation mark');
    const banned = text.match(BANNED);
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
      if (!SERVICE_LINK.test(body)) (draft ? warn : fail)(rel, 'no link to a service, government, how-we-work or booking page (internal link)');
      if (!OUTSIDE_LINK.test(body)) warn(rel, 'no link to an outside source (add one only if the post rests on a real source)');
      if (!headings.length) warn(rel, 'no headings: use short level 2 headings, written as the question a reader would ask');
      else if (!headings.some((h) => h.endsWith('?'))) warn(rel, 'no heading reads as a question');
      if (words(body) < 150) warn(rel, `only ${words(body)} words: thin content (do not pad, but check the post answers the question fully)`);
    } else {
      const copy = (data.sections ?? []).map((s) => `${s?.heading ?? ''} ${s?.body ?? ''}`).join(' ');
      if (/\]\(|https?:\/\/|<\w+[^>]*>|\*\*|^#{1,6}\s/m.test((data.sections ?? []).map((s) => s?.body ?? '').join('\n'))) fail(rel, 'landing text is shown as plain text: no links, HTML or Markdown in a section (the one button is the only link)');
      if (data.noindex === false) warn(rel, 'noindex is off: this ad page can appear in search results. Only on purpose, with the owner\'s agreement');
      if (data.variant === 'standard') warn(rel, 'standard layout keeps the full menu, which competes with the one button. Use focused unless there is a reason');
      if (typeof data.ctaHref === 'string' && /^https:/.test(data.ctaHref)) warn(rel, 'the button leaves this site, so the booking and its tracking are not on our pages');
      if (words(copy) > 350) warn(rel, `${words(copy)} words of copy: keep an ad page short (about 350 words or fewer)`);
      const toBooking = data.ctaHref === undefined || /^\/book-a-call\/?$/.test(String(data.ctaHref));
      if (toBooking && !/free call/i.test(String(data.ctaLabel ?? ''))) warn(rel, 'the button goes to the booking page: say "promotional free call" in the label (for example "Book a promotional free call")');
    }
  }
}

if (warnings.length) console.log(`check-content-source: ${warnings.length} item(s) for a reviewer, not failures\n- ${warnings.join('\n- ')}`);
if (problems.length) {
  console.error(`check-content-source: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-content-source: OK (${checked} file(s) checked)`);
