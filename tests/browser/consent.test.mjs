// Browser tests for analytics consent, including cookieless counting (PUBLIC_FEATURE_ANALYTICS_COOKIELESS).
// They run a real Chromium against a built site with every switch on (the CI "flags on" job builds it first).
// Nothing leaves the machine: /api/geo is answered by each test, PostHog and Tag Manager hosts are answered with
// empty responses and recorded, and every other off-site request is aborted.
// The "switch off" cases rewrite the built config blob, so one build covers both settings.
// Usage: npm run build (with the switches on), then npm run test:browser. HCI_DIST picks another built folder.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const DIST = process.env.HCI_DIST ?? 'dist';
const SENTINEL = '$posthog_cookieless';
const home = readFileSync(join(DIST, 'index.html'), 'utf8');
const blob = JSON.parse(home.match(/<script[^>]*id="hci-analytics-config"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? 'null');
// The PostHog library is found by its content, as scripts/verify-build.mjs does; it is the only large file naming it.
const posthogChunk = readdirSync(join(DIST, '_astro')).find((f) => f.endsWith('.js') && statSync(join(DIST, '_astro', f)).size > 50_000 && /posthog/i.test(readFileSync(join(DIST, '_astro', f), 'utf8')));

let site;
let browser;
before(async () => {
  assert.ok(blob?.posthogKey && blob?.gtmId, 'build the site with analytics on (PostHog and Tag Manager configured) first');
  assert.equal(blob.cookieless, true, 'build the site with PUBLIC_FEATURE_ANALYTICS_COOKIELESS=true first');
  assert.ok(posthogChunk, 'the PostHog library was not found in the build');
  site = await serve(DIST);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await site?.close(); });

// One visitor: a fresh browser profile with the answers and recordings for one scenario.
async function visitor({ restricted = false, geoStatus = 200, switchOff = false, gpc = false, dnt = false, stored = null } = {}) {
  // PostHog drops events from browsers that look automated (its bot filter reads the user agent, the browser brand
  // list and navigator.webdriver), so the tests look like an ordinary Chrome, as a real visitor's browser does.
  const userAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`;
  const context = await browser.newContext({ serviceWorkers: 'block', userAgent });
  const log = { geo: 0, chunk: 0, gtm: 0, posthog: 0, events: [] };
  await context.addInitScript(({ gpc, dnt, stored }) => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    if (gpc) Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true });
    if (dnt) Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' });
    // Saved state from an earlier visit, written once per tab before the site's scripts run.
    if (stored && !sessionStorage.getItem('hci_test_seeded')) {
      sessionStorage.setItem('hci_test_seeded', '1');
      for (const [k, v] of Object.entries(stored)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }, { gpc, dnt, stored });
  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === site.origin) {
      if (url.pathname === '/api/geo') {
        log.geo++;
        return route.fulfill({ status: geoStatus, contentType: 'application/json', body: JSON.stringify({ restricted }) });
      }
      if (url.pathname === `/_astro/${posthogChunk}`) log.chunk++;
      if (switchOff && req.resourceType() === 'document') {
        const res = await route.fetch();
        const body = (await res.text()).replace(',"cookieless":true', '');
        return route.fulfill({ response: res, body });
      }
      return route.continue();
    }
    if (url.hostname.endsWith('.posthog.com')) {
      log.posthog++;
      for (const e of decodeEvents(req)) log.events.push({ event: e.event, id: e.properties?.distinct_id, cookieless: e.properties?.$cookieless_mode === true });
      return route.fulfill({ status: 200, contentType: url.pathname.endsWith('.js') ? 'text/javascript' : 'application/json', body: url.pathname.endsWith('.js') ? '' : '{"status":1}' });
    }
    if (url.hostname === 'www.googletagmanager.com') {
      log.gtm++;
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  return { context, page, log };
}

// PostHog sends events gzipped, base64-encoded in a form field, or as plain JSON, depending on the browser.
function decodeEvents(req) {
  const buf = req.postDataBuffer();
  if (!buf || !buf.length) return [];
  let text;
  try { text = gunzipSync(buf).toString('utf8'); } catch { text = buf.toString('utf8'); }
  if (text.startsWith('data=')) text = Buffer.from(decodeURIComponent(text.slice(5)), 'base64').toString('utf8');
  try { const v = JSON.parse(text); return Array.isArray(v) ? v : v.batch ?? [v]; } catch { return []; }
}

async function waitFor(check, ms = 6000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (check()) return true; await new Promise((r) => setTimeout(r, 100)); }
  return check();
}
const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms));
const pageviews = (log) => log.events.filter((e) => e.event === '$pageview');
const visible = (page, id) => page.locator(`#${id}`).isVisible();
async function reloading(page, action) { await Promise.all([page.waitForEvent('load'), action()]); }

test('opt-in region: nothing loads before a choice, and Reject loads nothing, cookieless included', async () => {
  const { context, page, log } = await visitor({ restricted: true });
  await page.goto(site.origin + '/');
  assert.ok(await waitFor(() => log.geo === 1));
  assert.ok(await visible(page, 'hci-consent-banner'));
  await page.click('#hci-consent-reject');
  await settle();
  assert.deepEqual({ chunk: log.chunk, posthog: log.posthog, gtm: log.gtm }, { chunk: 0, posthog: 0, gtm: 0 });
  await page.goto(site.origin + '/about/');
  await settle();
  assert.deepEqual({ chunk: log.chunk, posthog: log.posthog, gtm: log.gtm }, { chunk: 0, posthog: 0, gtm: 0 });
  await context.close();
});

test('opt-in region: Accept counts with an id; withdrawing is a full stop, not cookieless', async () => {
  const { context, page, log } = await visitor({ restricted: true });
  await page.goto(site.origin + '/');
  await page.waitForSelector('#hci-consent-banner:not([hidden])');
  await page.click('#hci-consent-accept');
  assert.ok(await waitFor(() => pageviews(log).length === 1 && log.events.some((e) => e.event === 'consent_granted')));
  assert.ok(log.events.every((e) => e.id && e.id !== SENTINEL && !e.cookieless), JSON.stringify(log.events));
  assert.equal(log.gtm, 1);
  // Withdraw from the footer: Tag Manager was loaded, so the page reloads without it.
  await page.click('[data-consent-settings]');
  const before = log.posthog;
  await reloading(page, () => page.click('#hci-consent-reject'));
  await settle();
  assert.equal(log.posthog, before, 'nothing may be sent to PostHog after withdrawal in an opt-in region');
  assert.equal(log.chunk, 1, 'PostHog must not be fetched again after withdrawal');
  await context.close();
});

for (const signal of ['gpc', 'dnt']) {
  test(`${signal.toUpperCase()} with the cookieless switch on: no lookup, nothing before a choice, Reject loads nothing`, async () => {
    const { context, page, log } = await visitor({ [signal]: true });
    await page.goto(site.origin + '/');
    await page.waitForSelector('#hci-consent-banner:not([hidden])');
    await page.click('#hci-consent-reject');
    await settle();
    assert.deepEqual({ geo: log.geo, chunk: log.chunk, posthog: log.posthog, gtm: log.gtm }, { geo: 0, chunk: 0, posthog: 0, gtm: 0 });
    await context.close();
  });
}

for (const signal of ['gpc', 'dnt']) {
  test(`${signal.toUpperCase()} with the cookieless switch on: Accept still counts, with an id (PostHog's own DNT refusal stays off)`, async () => {
    const { context, page, log } = await visitor({ [signal]: true });
    await page.goto(site.origin + '/');
    await page.waitForSelector('#hci-consent-banner:not([hidden])');
    await page.click('#hci-consent-accept');
    assert.ok(await waitFor(() => pageviews(log).length === 1 && log.events.some((e) => e.event === 'consent_granted')));
    assert.ok(log.events.every((e) => e.id && e.id !== SENTINEL && !e.cookieless), JSON.stringify(log.events));
    await context.close();
  });
}

test('a default-on choice saved earlier does not outlast GPC: the banner shows, nothing loads', async () => {
  const stored = { hci_consent_v1: { analytics: true, implied: true, updatedAt: new Date().toISOString() } };
  const { context, page, log } = await visitor({ gpc: true, stored });
  await page.goto(site.origin + '/');
  await page.waitForSelector('#hci-consent-banner:not([hidden])');
  await settle();
  assert.deepEqual({ geo: log.geo, chunk: log.chunk, posthog: log.posthog, gtm: log.gtm }, { geo: 0, chunk: 0, posthog: 0, gtm: 0 });
  await context.close();
});

test('lookup fails: treated as an opt-in region', async () => {
  const { context, page, log } = await visitor({ geoStatus: 500 });
  await page.goto(site.origin + '/');
  await page.waitForSelector('#hci-consent-banner:not([hidden])');
  await page.click('#hci-consent-reject');
  await settle();
  assert.deepEqual({ chunk: log.chunk, posthog: log.posthog }, { chunk: 0, posthog: 0 });
  await context.close();
});

test('other regions: on by default with one page view per page and one id; Turn off switches to cookieless counting', async () => {
  const { context, page, log } = await visitor({ restricted: false });
  await page.goto(site.origin + '/');
  await page.waitForSelector('#hci-consent-notice:not([hidden])');
  assert.ok(await waitFor(() => pageviews(log).length === 1));
  await page.goto(site.origin + '/about/');
  assert.ok(await waitFor(() => pageviews(log).length === 2));
  await settle();
  const ids = new Set(log.events.map((e) => e.id));
  assert.equal(ids.size, 1, `one id across pages: ${[...ids]}`);
  assert.ok(!ids.has(SENTINEL) && log.events.every((e) => !e.cookieless));
  assert.ok(!log.events.some((e) => e.event === '$opt_in'), 'a default-on visitor did not opt in, so no $opt_in record');
  assert.equal(pageviews(log).length, 2, 'exactly one page view per page');
  assert.equal(log.geo, 1, 'the region answer is cached');
  const knownId = [...ids][0];

  await page.click('[data-consent-settings]');
  const from = log.events.length;
  await reloading(page, () => page.click('#hci-consent-reject'));
  assert.ok(await waitFor(() => log.events.slice(from).some((e) => e.event === '$pageview')));
  await settle();
  const after = log.events.slice(from);
  assert.ok(after.length > 0 && after.every((e) => e.id === SENTINEL && e.cookieless), JSON.stringify(after));
  assert.equal(after.filter((e) => e.event === '$pageview').length, 1);
  const stored = await page.evaluate(() => Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  assert.ok(!stored.some(([k]) => k.startsWith('ph_')), `no PostHog identity stored: ${stored.map(([k]) => k)}`);
  assert.ok(!stored.some(([, v]) => v?.includes(knownId)), 'the earlier id is gone from storage');
  await context.close();
});

test('returning visitor who turned analytics off, with a stale PostHog consent flag: one cookieless page view only', async () => {
  const stored = {
    hci_consent_v1: { analytics: false, updatedAt: new Date().toISOString() },
    hci_region_v1: { restricted: false, ok: true, at: Date.now() },
    [`__ph_opt_in_out_${blob.posthogKey}`]: '1',
  };
  const { context, page, log } = await visitor({ restricted: false, stored });
  await page.goto(site.origin + '/');
  assert.ok(await waitFor(() => pageviews(log).length === 1));
  await settle();
  assert.equal(log.geo, 0, 'the cached region is used');
  assert.ok(log.events.length > 0 && log.events.every((e) => e.id === SENTINEL && e.cookieless), JSON.stringify(log.events));
  assert.equal(pageviews(log).length, 1);
  assert.equal(log.gtm, 0, 'Tag Manager never loads without consent');
  assert.ok(!(await visible(page, 'hci-consent-banner')) && !(await visible(page, 'hci-consent-notice')));
  const keys = await page.evaluate(() => Object.keys(localStorage));
  assert.ok(!keys.some((k) => k.startsWith('ph_')), `no PostHog identity stored: ${keys}`);

  // Accepting later moves to counting with an id, starting with this page.
  await page.click('[data-consent-settings]');
  const from = log.events.length;
  await page.click('#hci-consent-accept');
  assert.ok(await waitFor(() => log.events.slice(from).some((e) => e.event === 'consent_granted')));
  const after = log.events.slice(from);
  assert.ok(after.every((e) => e.id !== SENTINEL && !e.cookieless), JSON.stringify(after));
  assert.ok(after.some((e) => e.event === '$opt_in') && after.filter((e) => e.event === '$pageview').length === 1, JSON.stringify(after));
  await context.close();
});

test('switch off: turning off through Cookie settings is a full stop, as before', async () => {
  const { context, page, log } = await visitor({ restricted: false, switchOff: true });
  await page.goto(site.origin + '/');
  await page.waitForSelector('#hci-consent-notice:not([hidden])');
  assert.ok(await waitFor(() => pageviews(log).length === 1));
  const before = log.posthog;
  await page.click('[data-consent-settings]');
  await reloading(page, () => page.click('#hci-consent-reject'));
  await settle();
  assert.equal(log.posthog, before, 'nothing is sent after Turn off');
  assert.equal(log.chunk, 1, 'PostHog is not fetched again');
  await context.close();
});

test('switch off: a returning visitor who turned analytics off triggers no lookup and no download', async () => {
  const stored = { hci_consent_v1: { analytics: false, updatedAt: new Date().toISOString() } };
  const { context, page, log } = await visitor({ restricted: false, switchOff: true, stored });
  await page.goto(site.origin + '/');
  await settle();
  assert.deepEqual({ geo: log.geo, chunk: log.chunk, posthog: log.posthog, gtm: log.gtm }, { geo: 0, chunk: 0, posthog: 0, gtm: 0 });
  await context.close();
});
