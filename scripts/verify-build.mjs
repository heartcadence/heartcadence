// Checks the built site in dist/ for mistakes that a green build does not catch.
// Run after `npm run build`:  node scripts/verify-build.mjs   (optional argument: the folder, default "dist")
// It reads files only. It runs in CI (see .github/workflows/ci.yml), not in the Cloudflare build.
// Exit code 0 = every check passed. Any other = at least one failed, listed below.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const MIN_PAGES = 24; // pages in the build on 2026-12-05; raise it when pages are added
const MAX_HEADER_LINE = 2000; // Cloudflare limit: characters per line in _headers
const MAX_HEADER_RULES = 100; // Cloudflare limit: rules (path blocks) in _headers

const failures = [];
const fail = (message) => failures.push(message);

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}
const rel = (file) => relative(dist, file).split(sep).join('/');

if (!existsSync(dist)) {
  console.error(`verify-build: "${dist}" does not exist. Run "npm run build" first.`);
  process.exit(1);
}
const files = walk(dist);
const html = files.filter((f) => f.endsWith('.html'));

// 1. _headers exists and is within Cloudflare's limits (a bad file silently drops the security headers).
const headersPath = join(dist, '_headers');
if (!existsSync(headersPath)) {
  fail('dist/_headers is missing, so no security headers would be served.');
} else {
  // Split on \n and strip \r so a Windows checkout is not counted as longer than it is.
  const lines = readFileSync(headersPath, 'utf8').split('\n').map((l) => l.replace(/\r$/, ''));
  lines.forEach((line, i) => {
    if (line.length > MAX_HEADER_LINE) fail(`_headers line ${i + 1} is ${line.length} characters (limit ${MAX_HEADER_LINE}).`);
  });
  // A rule starts at a line with no indent that is not blank and not a comment.
  const rules = lines.filter((l) => l.trim() !== '' && !l.startsWith('#') && !/^\s/.test(l)).length;
  if (rules > MAX_HEADER_RULES) fail(`_headers has ${rules} rules (limit ${MAX_HEADER_RULES}).`);

  // One Content-Security-Policy per path (browsers enforce every policy they receive and Cloudflare joins repeats with
  // commas). The site-wide "/*" rule must have exactly one, and it must keep the basics. A path that replaces it
  // starts with "! Content-Security-Policy" and then sets one of its own.
  const blocks = [];
  lines.forEach((line) => {
    if (line.trim() !== '' && !line.startsWith('#') && !/^\s/.test(line)) blocks.push({ path: line.trim(), csp: [], removes: false });
    else if (blocks.length > 0 && /^\s+Content-Security-Policy\s*:/i.test(line)) blocks[blocks.length - 1].csp.push(line.replace(/^\s+Content-Security-Policy\s*:\s*/i, ''));
    else if (blocks.length > 0 && /^\s+!\s*Content-Security-Policy/i.test(line)) blocks[blocks.length - 1].removes = true;
  });
  for (const b of blocks) {
    if (b.csp.length > 1) fail(`_headers: "${b.path}" has ${b.csp.length} Content-Security-Policy lines (expected at most 1).`);
    if (b.path !== '/*' && b.csp.length === 1 && !b.removes) fail(`_headers: "${b.path}" sets its own CSP without "! Content-Security-Policy", so the browser would enforce two policies.`);
  }
  const site = blocks.find((b) => b.path === '/*');
  if (!site || site.csp.length !== 1) fail('_headers: the "/*" rule must have exactly one Content-Security-Policy line.');
  else {
    const csp = site.csp[0];
    if (!/(^|; )default-src 'self'(;|$)/.test(csp)) fail("_headers: CSP is missing default-src 'self'.");
    if (!/(^|; )frame-ancestors 'none'(;|$)/.test(csp)) fail("_headers: CSP is missing frame-ancestors 'none'.");
    if (/unsafe-eval/.test(csp)) fail("_headers: CSP allows 'unsafe-eval'.");
  }

  // X-Robots-Tag may appear only under rules for pages.dev addresses. Under a path-only rule such as /*
  // it would also hide heartcadence.com from search engines.
  let rule = '';
  lines.forEach((line, i) => {
    if (line.trim() !== '' && !line.startsWith('#') && !/^\s/.test(line)) rule = line.trim();
    else if (/^\s+X-Robots-Tag\s*:/i.test(line) && !/^https:\/\/[^/]*pages\.dev\//.test(rule)) {
      fail(`_headers line ${i + 1}: X-Robots-Tag under "${rule}" would apply to the live site. Scope it to pages.dev hosts.`);
    }
  });
}

// 2. Page count did not collapse.
if (html.length < MIN_PAGES) fail(`only ${html.length} HTML pages built (expected at least ${MIN_PAGES}).`);

// 3. Every page has exactly one canonical link.
for (const file of html) {
  const count = (readFileSync(file, 'utf8').match(/<link[^>]*rel="canonical"/g) ?? []).length;
  if (count !== 1) fail(`${rel(file)} has ${count} canonical links (expected 1).`);
}

// 4. Scorecards stay hidden until the launch task (KB-165): noindex on the page, absent from the sitemap.
// Remove this check, and the sitemap filter in astro.config.mjs, when the scorecards launch.
for (const file of html.filter((f) => rel(f).startsWith('scorecards/'))) {
  if (!/<meta[^>]*name="robots"[^>]*noindex/.test(readFileSync(file, 'utf8'))) fail(`${rel(file)} is missing noindex.`);
}
for (const file of files.filter((f) => /sitemap.*\.xml$/.test(f))) {
  if (readFileSync(file, 'utf8').includes('/scorecards/')) fail(`${rel(file)} lists a scorecard page.`);
}

// 4b. Analytics (feat/analytics-consent). The hosts in the CSP must match what the pages load: a page that loads
// PostHog or Tag Manager needs its hosts in the policy (or the tool silently fails), and a build with analytics
// off must not carry them. Draft privacy wording must not be published with an open [CONFIRM] in it.
// CI sets HCI_ALLOW_DRAFT_WORDING=true for the flags-on build of a pull request into dev, so draft wording does not
// turn every PR red; the check stays strict everywhere else (a local build, the flags-off build, and launch gate 1 in
// the CI flags-on job, which only reports for now).
const allowDraftWording = process.env.HCI_ALLOW_DRAFT_WORDING === 'true';
{
  const headersText = existsSync(headersPath) ? readFileSync(headersPath, 'utf8') : '';
  const siteCsp = (headersText.match(/^\s+Content-Security-Policy\s*:(.*)$/m) ?? [])[1] ?? '';
  let posthog = false;
  let gtm = false;
  for (const file of html) {
    const text = readFileSync(file, 'utf8');
    if (!allowDraftWording && text.includes('[CONFIRM')) fail(`${rel(file)} still contains a [CONFIRM] placeholder.`);
    const blob = text.match(/<script[^>]*id="hci-analytics-config"[^>]*>([\s\S]*?)<\/script>/);
    if (blob) {
      try {
        const cfg = JSON.parse(blob[1]);
        if (cfg.posthogKey) posthog = true;
        if (cfg.gtmId) gtm = true;
      } catch {
        fail(`${rel(file)} has an unreadable analytics config.`);
      }
    }
  }
  if (posthog && !/posthog\.com/.test(siteCsp)) fail('Pages load PostHog but the CSP has no PostHog host.');
  if (!posthog && /posthog\.com/.test(siteCsp)) fail('The CSP allows PostHog but no page loads it.');
  if (gtm && !/googletagmanager\.com/.test(siteCsp)) fail('Pages load Google Tag Manager but the CSP has no Tag Manager host.');
  if (!gtm && /googletagmanager\.com/.test(siteCsp)) fail('The CSP allows Google Tag Manager but no page loads it.');
}

// 5. Nothing secret-shaped was copied into the build.
for (const file of files) {
  if (/(^|\/)(\.dev\.vars|\.env)[^/]*$/.test(rel(file)) && !rel(file).endsWith('.example')) {
    fail(`${rel(file)} looks like a secrets file inside dist.`);
  }
}
const SECRET_NAMES = ['GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN'];
for (const file of files.filter((f) => /\.(html|js|css|txt|xml|json|map)$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  for (const name of SECRET_NAMES) if (text.includes(name)) fail(`${rel(file)} mentions ${name}; server secrets must not reach the browser.`);
}

if (failures.length > 0) {
  console.error(`verify-build: ${failures.length} problem(s) found in "${dist}":`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`verify-build: OK (${html.length} pages, ${files.length} files checked in "${dist}").`);
