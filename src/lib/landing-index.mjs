// Which landing pages may appear in search, read from the landing files at build time.
// The sitemap setup in astro.config.mjs runs before the content system exists, so this reads the
// "noindex:" line at the top of each landing file directly. The landing schema still checks the real value.
// A landing page is hidden from search unless its file says `noindex: false`, so only those pages are listed.
import fs from 'node:fs';
import path from 'node:path';

function noindexValue(text) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!head) return undefined;
  const line = head[1].split(/\r?\n/).find((l) => /^noindex:/.test(l));
  return line ? line.slice('noindex:'.length).trim().replace(/\s+#.*$/, '') : undefined;
}

// The paths of landing pages that opted in to search, for example "/lp/certificate-readiness/".
export function indexableLandingPaths(root = path.join(process.cwd(), 'src/content/landing')) {
  if (!fs.existsSync(root)) return new Set();
  const paths = fs
    .readdirSync(root)
    .filter((name) => name.endsWith('.md'))
    .filter((name) => noindexValue(fs.readFileSync(path.join(root, name), 'utf8')) === 'false')
    .map((name) => `/lp/${name.replace(/\.md$/, '')}/`);
  return new Set(paths);
}

// For the sitemap filter: true for any page that is not a landing page, and for landing pages that opted in.
export function landingSitemapFilter() {
  const indexable = indexableLandingPaths();
  return (page) => !page.includes('/lp/') || indexable.has(new URL(page).pathname);
}
