// Real "last modified" dates for the sitemap, read from the blog files at build time.
// The sitemap setup in astro.config.mjs runs before the content system exists, so this reads the
// small "key: value" lines at the top of each post directly. The post schema still checks the real values.
// With no blog files, or the blog switch off, no blog page is built and this changes nothing.
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://heartcadence.com';
const DAY = /^\d{4}-\d{2}-\d{2}/;

function frontmatterValue(text, key) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!head) return undefined;
  const line = head[1].split(/\r?\n/).find((l) => l.startsWith(`${key}:`));
  return line ? line.slice(key.length + 1).trim().replace(/^['"]|['"]$/g, '') : undefined;
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : entry.name.endsWith('.md') ? [full] : [];
  });
}

export function blogLastmods(root = path.join(process.cwd(), 'src/content/blog')) {
  const dates = new Map();
  let newest = '';
  for (const file of walk(root)) {
    const text = fs.readFileSync(file, 'utf8');
    if (frontmatterValue(text, 'draft') !== 'false') continue;
    const day = frontmatterValue(text, 'updatedDate') || frontmatterValue(text, 'publishedDate');
    if (!day || !DAY.test(day)) continue;
    const id = path.relative(root, file).split(path.sep).join('/').replace(/\.md$/, '');
    dates.set(`${SITE_URL}/blog/${id}/`, day.slice(0, 10));
    if (day.slice(0, 10) > newest) newest = day.slice(0, 10);
  }
  if (newest) dates.set(`${SITE_URL}/blog/`, newest);
  return dates;
}

// For @astrojs/sitemap: adds lastmod to blog URLs only. Every other URL is left as it was.
export function blogSerialize() {
  const dates = blogLastmods();
  return (item) => {
    const lastmod = dates.get(item.url);
    return lastmod ? { ...item, lastmod } : item;
  };
}
