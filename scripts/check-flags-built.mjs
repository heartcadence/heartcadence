// Confirms that each PUBLIC_FEATURE_* switch set to "true" actually changed the build in "dist".
// Why: with a junk key or a mistyped switch a "flags on" build can quietly come out as a flags-off build and pass every
// other check. This makes that fail. Run it after "npm run build" in the same environment (the CI "flags on" job).
// Landing pages come from content files; none exist yet, so that switch is only reported, not checked.
// Usage: node scripts/check-flags-built.mjs [dist]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const on = (name) => process.env[`PUBLIC_FEATURE_${name}`] === 'true';
const read = (rel) => (existsSync(join(dist, rel)) ? readFileSync(join(dist, rel), 'utf8') : null);
const problems = [];
const checked = [];

if (!existsSync(dist)) {
  console.error(`check-flags-built: "${dist}" does not exist. Run the build first.`);
  process.exit(1);
}
const headers = read('_headers') ?? '';
const csp = (headers.match(/^\s+Content-Security-Policy\s*:(.*)$/m) ?? [])[1] ?? '';

if (on('ANALYTICS')) {
  checked.push('ANALYTICS');
  const page = read('privacy/index.html') ?? '';
  const blob = page.match(/<script[^>]*id="hci-analytics-config"[^>]*>([\s\S]*?)<\/script>/);
  if (!blob) problems.push('ANALYTICS is on, but the privacy page has no analytics config (a junk key or id turns the feature off).');
  else {
    try {
      const cfg = JSON.parse(blob[1]);
      if (!cfg.posthogKey) problems.push('ANALYTICS is on, but PostHog is not configured in the built pages (PUBLIC_POSTHOG_KEY rejected?).');
      if (!cfg.gtmId) problems.push('ANALYTICS is on, but Tag Manager is not configured in the built pages (PUBLIC_GTM_ID rejected?).');
    } catch {
      problems.push('ANALYTICS is on, but the analytics config on the privacy page is unreadable.');
    }
  }
  if (!/posthog\.com/.test(csp)) problems.push('ANALYTICS is on, but the Content-Security-Policy has no PostHog host.');
  if (!/googletagmanager\.com/.test(csp)) problems.push('ANALYTICS is on, but the Content-Security-Policy has no Tag Manager host.');
}

if (on('ANALYTICS_COOKIELESS')) {
  checked.push('ANALYTICS_COOKIELESS');
  const page = read('privacy/index.html') ?? '';
  const blob = page.match(/<script[^>]*id="hci-analytics-config"[^>]*>([\s\S]*?)<\/script>/);
  let cookieless = false;
  try { cookieless = !!blob && JSON.parse(blob[1]).cookieless === true; } catch { /* reported below */ }
  if (!cookieless) problems.push('ANALYTICS_COOKIELESS is on, but the analytics config has no cookieless setting (it needs ANALYTICS on and a valid PUBLIC_POSTHOG_KEY).');
}

if (on('BLOG')) {
  checked.push('BLOG');
  const blogDir = join(dist, 'blog');
  const posts = existsSync(blogDir) ? readdirSync(blogDir).filter((d) => existsSync(join(blogDir, d, 'index.html'))) : [];
  if (!existsSync(join(blogDir, 'index.html'))) problems.push('BLOG is on, but dist/blog/index.html was not built.');
  else if (posts.length === 0) problems.push('BLOG is on, but no blog post pages were built.');
}

if (on('BOOKING')) {
  checked.push('BOOKING');
  const page = read('book-a-call/index.html') ?? '';
  if (!/turnstile/i.test(page)) problems.push('BOOKING is on, but the book-a-call page has no booking flow (PUBLIC_TURNSTILE_SITE_KEY missing?).');
  if (!/challenges\.cloudflare\.com/.test(csp)) problems.push('BOOKING is on, but the Content-Security-Policy has no Cloudflare Turnstile host.');
}

if (on('LANDING')) checked.push('LANDING (reported only: no landing content exists yet)');

if (on('ANNOUNCEMENT')) {
  checked.push('ANNOUNCEMENT');
  // The banner itself can be empty (no entry, or past its end date), so only a reported note for the home page.
  const home = read('index.html') ?? '';
  // The banner styles itself in an inline style tag; a stray template wrapper there silently drops every rule.
  if (/class="hci-announce"/.test(home) && !/<style>\.hci-announce \{/.test(home)) problems.push('ANNOUNCEMENT: the banner style on the home page is malformed (expected <style>.hci-announce {...).');
  if (!/class="hci-announce"/.test(home)) console.log('check-flags-built: note: ANNOUNCEMENT is on, but the home page has no banner (no entry, or past its end date).');
  // With landing pages built, a focused page must carry the menu for banner visitors.
  const lp = join(dist, 'lp');
  const lpPages = existsSync(lp) ? readdirSync(lp).filter((d) => existsSync(join(lp, d, 'index.html'))) : [];
  for (const d of lpPages) {
    const page = read(join('lp', d, 'index.html')) ?? '';
    // A standard page has the menu anyway; a focused page has it only through the banner rule (marked data-via-nav).
    if (!/id="menu-button"/.test(page)) problems.push(`ANNOUNCEMENT is on, but /lp/${d}/ has no menu for banner visitors (data-via-nav).`);
  }
}

if (checked.length === 0) problems.push('no PUBLIC_FEATURE_* switch is set to "true", so this is not a flags-on build.');

if (problems.length) {
  console.error(`check-flags-built: ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`check-flags-built: OK (${checked.join(', ')}).`);
