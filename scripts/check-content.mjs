// Checks the built blog (dist/blog) and landing pages (dist/lp) against the content checklist in
// docs/integrations/content-seo-checklist.md. Run after a build: node scripts/check-content.mjs [dist]
// With the blog and landing switches off there are no such pages and the script passes.
// It reads the built HTML only. It does not change anything and needs no packages.
// The rules (word lists, limits, link lists) are in scripts/content-rules.mjs, shared with check-content-source.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { LIMITS, BANNED_RE, EM_DASH, EXCLAMATION_IN_TEXT, SERVICE_LINK_HTML, outsideLinksInHtml, GENERIC_LINK_TEXT } from './content-rules.mjs';

const dist = path.resolve(process.argv[2] ?? 'dist');
const problems = [];
const fail = (page, message) => problems.push(`${page}: ${message}`);
const warnings = [];
const warn = (page, message) => warnings.push(`${page}: ${message}`);

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : e.name === 'index.html' ? [full] : [];
  });
}

const pages = [...walk(path.join(dist, 'blog')), ...walk(path.join(dist, 'lp'))];
const titles = new Map();
const noindexUrls = new Set();
const indexableLanding = new Set(); // landing pages whose file says noindex: false
const strip = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');

for (const file of pages) {
  const rel = '/' + path.relative(dist, path.dirname(file)).replace(/\\/g, '/') + '/';
  const html = fs.readFileSync(file, 'utf8');
  const isPost = rel.startsWith('/blog/') && rel !== '/blog/';
  const isLanding = rel.startsWith('/lp/');
  const main = (html.match(/<main[\s\S]*?<\/main>/) ?? [html])[0];

  // Page basics
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(rel, 'needs exactly one h1');
  if ((html.match(/<link rel="canonical"/g) ?? []).length !== 1) fail(rel, 'needs exactly one canonical link');
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) ?? [])[1];
  if (!title) fail(rel, 'missing title');
  else if (titles.has(title)) fail(rel, `title is the same as ${titles.get(title)}`);
  else titles.set(title, rel);
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1];
  if (!desc || desc.length < LIMITS.description.min || desc.length > LIMITS.description.max) fail(rel, `description missing or not ${LIMITS.description.min} to ${LIMITS.description.max} characters`);
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) noindexUrls.add(rel);
  if (isLanding && !noindexUrls.has(rel)) {
    indexableLanding.add(rel);
    console.log(`note: ${rel} is open to search engines (its file says noindex: false; landing pages are hidden by default)`);
  }

  // Headings in order, no skipped level
  const levels = [...main.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) fail(rel, `heading level jumps from h${levels[i - 1]} to h${levels[i]}`);

  // Images need alt text (empty alt is fine for decoration). Links need descriptive text.
  for (const img of html.match(/<img\b[^>]*>/g) ?? []) if (!/\salt=/.test(img)) fail(rel, 'an image has no alt attribute');
  for (const m of main.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
    const text = strip(m[1]).trim().toLowerCase();
    if (GENERIC_LINK_TEXT.test(text)) fail(rel, `link text "${text}" does not say where it goes`);
  }

  // Structured data: every block must parse; posts need full Article and BreadcrumbList data.
  const nodes = [];
  for (const block of html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) ?? []) {
    try {
      const data = JSON.parse(block.replace(/<\/?script[^>]*>/g, ''));
      nodes.push(...(data['@graph'] ?? [data]));
    } catch {
      fail(rel, 'a JSON-LD block is not valid JSON');
    }
  }
  if (isPost) {
    const article = nodes.find((n) => n['@type'] === 'Article');
    if (!article) fail(rel, 'no Article data');
    else {
      for (const key of ['headline', 'description', 'image', 'datePublished', 'dateModified', 'author', 'publisher', 'mainEntityOfPage']) if (!article[key]) fail(rel, `Article data is missing ${key}`);
      if (article.author && typeof article.author === 'string') fail(rel, 'Article author must be an object, not text');
      if (article.publisher && !article.publisher.logo) fail(rel, 'Article publisher has no logo');
    }
    if (!nodes.some((n) => n['@type'] === 'BreadcrumbList')) fail(rel, 'no BreadcrumbList data');
    const external = outsideLinksInHtml(main);
    if (external.length === 0) warn(rel, 'no link to an outside source (add one only if the post rests on a real source)');
    if (!SERVICE_LINK_HTML.test(main)) fail(rel, 'no link to a service or booking page');
    if (!/<time\b[^>]*datetime=/.test(main)) fail(rel, 'no visible published date');
  }

  // Brand voice in the visible text: no em dashes, exclamation marks or banned words.
  const text = strip(main);
  if (EM_DASH.test(text)) fail(rel, 'contains an em dash');
  if (EXCLAMATION_IN_TEXT.test(text)) fail(rel, 'contains an exclamation mark');
  const banned = text.match(BANNED_RE);
  if (banned) fail(rel, `contains the word "${banned[0]}"`);
}

// The sitemap must not list pages that ask search engines to skip them (a hidden landing page that leaks in fails here),
// and a landing page that opted in to search (noindex: false) must be listed.
const sitemap = path.join(dist, 'sitemap-0.xml');
if (fs.existsSync(sitemap)) {
  const listed = new Set();
  for (const m of fs.readFileSync(sitemap, 'utf8').matchAll(/<loc>https:\/\/[^/]+(\/(?:blog|lp)\/[^<]*)<\/loc>/g)) {
    listed.add(m[1]);
    if (noindexUrls.has(m[1])) fail(m[1], 'is in the sitemap but marked noindex');
  }
  for (const rel of indexableLanding) if (!listed.has(rel)) fail(rel, 'says noindex: false but is missing from the sitemap (see the sitemap filter in astro.config.mjs)');
}

if (warnings.length) console.log(`check-content: ${warnings.length} warning(s), not failures\n- ${warnings.join('\n- ')}`);
if (problems.length) {
  console.error(`check-content: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-content: OK (${pages.length} page(s) checked)`);
