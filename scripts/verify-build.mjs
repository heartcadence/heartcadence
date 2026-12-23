// Checks the built site in dist/ for mistakes that a green build does not catch.
// Run after `npm run build`:  node scripts/verify-build.mjs   (optional argument: the folder, default "dist")
// It reads files only. It runs in CI (see .github/workflows/ci.yml), not in the Cloudflare build.
// Exit code 0 = every check passed. Any other = at least one failed, listed below.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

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

// 4. Scorecards stay hidden until launch: noindex on the page, absent from the sitemap.
// Remove this check, and the sitemap filter in astro.config.mjs, when the scorecards launch.
for (const file of html.filter((f) => rel(f).startsWith('scorecards/'))) {
  if (!/<meta[^>]*name="robots"[^>]*noindex/.test(readFileSync(file, 'utf8'))) fail(`${rel(file)} is missing noindex.`);
}
for (const file of files.filter((f) => /sitemap.*\.xml$/.test(f))) {
  if (readFileSync(file, 'utf8').includes('/scorecards/')) fail(`${rel(file)} lists a scorecard page.`);
}

// 4a. No page in the sitemap asks search engines to skip it (for example a hidden landing page that leaks in).
for (const file of files.filter((f) => /sitemap-\d+\.xml$/.test(f))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/<loc>https:\/\/[^/<]+(\/[^<]*)<\/loc>/g)) {
    const page = join(dist, ...m[1].split('/').filter(Boolean), 'index.html');
    if (existsSync(page) && /<meta[^>]*name="robots"[^>]*noindex/.test(readFileSync(page, 'utf8'))) fail(`${rel(file)} lists ${m[1]}, which is marked noindex.`);
  }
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

// 4c. Performance budget. Sizes are gzip level 9 (Cloudflare serves Brotli, which is smaller, so these are
// conservative). Limits sit just above the larger of the flags-off and flags-on builds measured on 2026-12-06,
// so a real regression fails while ordinary content edits pass. Raise a limit only on purpose, in review.
{
  const gz = (file) => gzipSync(readFileSync(file), { level: 9 }).length;
  const KB = 1024;
  const HTML_LIMIT = 8 * KB; // largest page 7.6 KB (services, flags on)
  const HTML_EXCEPTIONS = {
    'technology-providers/index.html': 23 * KB, // 21.7 KB: one long page of provider listings (agreed exception)
  };
  const BLOG_LIMIT = 16 * KB; // blog pages, agreed exception: the index lists every post (about 0.11 KB each, 7.1 KB at 16 posts)
  const CSS_LIMIT = 6.5 * KB; // site stylesheet 5.7 KB (flags on)
  const JS_LIMIT = 6 * KB; // largest regular script 4.9 KB (scorecard page script)
  const INLINE_JS_LIMIT = 2000; // characters of inline script per page; 1708 today (theme and menu scripts)
  const STYLESHEETS_PER_PAGE = 2; // 1 everywhere, 2 on scorecard pages
  // Big libraries loaded only on demand. Found by content, not file name (bundler names change). Each must appear
  // at most once, and exactly once when its feature is in this build, so a rename or a second copy fails loudly.
  // The PostHog code is bundled whenever the analytics component is (even a Tag Manager-only build), so its
  // presence follows the component's config on the pages, not whether a PostHog key was set.
  const hasAnalytics = html.some((f) => readFileSync(f, 'utf8').includes('id="hci-analytics-config"'));
  const LIBRARIES = [
    { name: 'PDF library (scorecard "download PDF")', test: (t) => t.includes('PDFDocument'), limit: 190 * KB, expected: html.some((f) => rel(f).startsWith('scorecards/')) },
    { name: 'PostHog library (loaded only after consent)', test: (t) => /posthog/i.test(t), limit: 130 * KB, expected: hasAnalytics },
  ];
  for (const file of html) {
    const r = rel(file);
    const limit = HTML_EXCEPTIONS[r] ?? (r.startsWith('blog/') ? BLOG_LIMIT : HTML_LIMIT);
    if (gz(file) > limit) fail(`${r} is ${gz(file)} bytes compressed (limit ${limit}).`);
  }
  const big = files.filter((f) => /\.(js|css)$/.test(f) && gz(f) > (f.endsWith('.css') ? CSS_LIMIT : JS_LIMIT));
  for (const lib of LIBRARIES) {
    const found = big.filter((f) => f.endsWith('.js') && lib.test(readFileSync(f, 'utf8')));
    if (found.length > 1 || found.length !== (lib.expected ? 1 : 0)) fail(`${lib.name}: expected ${lib.expected ? 1 : 0} file, found ${found.length}.`);
    for (const f of found) if (gz(f) > lib.limit) fail(`${rel(f)} (${lib.name}) is ${gz(f)} bytes compressed (limit ${lib.limit}).`);
    for (const f of found) big.splice(big.indexOf(f), 1);
  }
  for (const f of big) fail(`${rel(f)} is ${gz(f)} bytes compressed (limit ${f.endsWith('.css') ? CSS_LIMIT : JS_LIMIT}).`);

  // Scripts and stylesheets per page. Which script files a page may load follows from what the build put on it,
  // not from settings: the scorecard script on scorecard pages, and each feature's script where that feature is.
  for (const file of html) {
    const r = rel(file);
    const text = readFileSync(file, 'utf8');
    const allowed = [
      r.startsWith('scorecards/') && '_slug_.astro',
      text.includes('id="hci-analytics-config"') && 'Analytics.astro',
      r === 'book-a-call/index.html' && 'BookingFlow.astro',
      r.startsWith('lp/') && 'LandingPage.astro',
      // Copies campaign tags onto booking links, so only on a page that has one (src/components/booking/CampaignTags.astro).
      text.includes('href="/book-a-call') && 'CampaignTags.astro',
    ].filter(Boolean);
    let inline = 0;
    for (const [, attrs, body] of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      const src = (attrs.match(/\ssrc="([^"]+)"/) ?? [])[1];
      if (!src) { if (!/application\/(ld\+)?json/.test(attrs)) inline += body.length; continue; }
      if (!/async|defer|type="module"/.test(attrs)) fail(`${r} loads ${src} without async, defer or module, which blocks the page from showing.`);
      if (!src.startsWith('/_astro/') || !allowed.some((a) => src.startsWith(`/_astro/${a}`))) fail(`${r} loads a script it should not: ${src}.`);
    }
    if (inline > INLINE_JS_LIMIT) fail(`${r} has ${inline} characters of inline script (limit ${INLINE_JS_LIMIT}).`);
    const sheets = (text.match(/<link[^>]*rel="stylesheet"[^>]*>/g) ?? []).length;
    if (sheets > STYLESHEETS_PER_PAGE) fail(`${r} links ${sheets} stylesheets (limit ${STYLESHEETS_PER_PAGE}).`);
    // Nothing from another site may load with the page: consent-gated tools are added later by script, never in HTML.
    // (This cannot see what those scripts do after consent; browser tests would.)
    for (const [, tag, attrs] of text.matchAll(/<(script|img|iframe|link|source|video|audio|embed|object)\b([^>]*)>/g)) {
      const url = (attrs.match(/\s(?:src|href|data|srcset)="(https?:\/\/[^"\s]+)/) ?? [])[1];
      if (!url || /^https:\/\/(www\.)?heartcadence\.com\//.test(url)) continue;
      if (tag === 'link' && !/rel="(stylesheet|preload|modulepreload|preconnect|dns-prefetch|prefetch|icon)"/.test(attrs)) continue;
      fail(`${r} loads ${url} from another site with the page.`);
    }
  }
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
