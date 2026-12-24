import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTrackSink, track } from '../../src/lib/track.ts';
import { BOOKING_COPY, assertBookingCopyReady } from '../../src/data/bookingCopy.ts';
import { bookingQuestionsAreFinal } from '../../src/data/bookingQuestions.ts';
import booking from '../../src/headers/booking.ts';
import { BOOKING_SOURCES, knownSource } from '../../src/data/bookingSources.ts';
import { tagsFromSearch } from '../../src/data/bookingTags.ts';
import { EMAIL_PATTERN } from '../../functions/_lib/booking/http.ts';
import { readFileSync } from 'node:fs';

test('booking_confirmed passes track() with plain properties only, and does nothing without a sink', () => {
  const seen: any[] = [];
  track('booking_confirmed', { hours_ahead: 30 }); // no sink yet: dropped
  setTrackSink((e, p) => seen.push([e, p]));
  track('booking_confirmed', { hours_ahead: 30, lang: 'en', email: 'x@example.invalid', name: 'Nope' });
  setTrackSink(null);
  assert.deepEqual(seen, [['booking_confirmed', { hours_ahead: 30, lang: 'en' }]]);
});

test('booking_confirmed carries the checked campaign tags, and nothing else from the address', () => {
  const seen: any[] = [];
  setTrackSink((e, p) => seen.push([e, p]));
  const utm = tagsFromSearch('?utm_source=newsletter&utm_medium=email&utm_campaign=it-pqc&utm_term=x%40y.example&utm_content=version-b&gclid=abc&fbclid=def&uid=42');
  track('booking_confirmed', { lang: 'en', from: 'it-pqc', ...utm });
  setTrackSink(null);
  assert.deepEqual(seen, [['booking_confirmed', { lang: 'en', from: 'it-pqc', utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'it-pqc', utm_content: 'version-b' }]]);
  const src = readFileSync(new URL('../../src/scripts/booking.ts', import.meta.url), 'utf8');
  assert.match(src, /track\('booking_confirmed', \{[^\n]*from: from \|\| 'none', \.\.\.utm \}\);/, 'the page passes the checked tags');
  const analytics = readFileSync(new URL('../../src/components/analytics/Analytics.astro', import.meta.url), 'utf8');
  assert.match(analytics, /hasAnalyticsConsent\(\) && posthog\) posthog\.capture\(event, props\)/, 'events are sent only with consent');
});

test('the page sends analytics only a listed landing label, never raw address text', () => {
  const src = readFileSync(new URL('../../src/scripts/booking.ts', import.meta.url), 'utf8');
  assert.match(src, /const from = sources\.includes\(fromParam\) \? fromParam : '';/, 'the address value is checked against the list');
  assert.match(src, /from: from \|\| 'none'/, 'analytics gets the checked label');
  assert.ok(!/fromParam[^;]*track\(|track\([^)]*fromParam/.test(src), 'the raw value never reaches track()');
  assert.ok(!/sessionStorage|localStorage/.test(src), 'nothing is stored in the browser');
  assert.deepEqual(knownSource('post-quantum'), 'post-quantum');
  for (const bad of ['x@example.invalid', 'POST-QUANTUM', 'toString', '__proto__', '', 'a'.repeat(41)]) assert.equal(knownSource(bad), '');
});

test('the placeholder guard fails a production build with the switch on, and only that', () => {
  assert.doesNotThrow(() => assertBookingCopyReady(true, bookingQuestionsAreFinal(), 'main'), 'the shipped wording is approved (2026-12-07), so Production may build');
  assert.throws(() => assertBookingCopyReady(true, true, 'main', true, false), /unapproved/, 'unapproved wording blocks Production');
  assert.throws(() => assertBookingCopyReady(true, false, 'main'), /unapproved/, 'placeholder questions block Production');
  assert.doesNotThrow(() => assertBookingCopyReady(true, false, 'dev'), 'preview builds are not blocked');
  assert.doesNotThrow(() => assertBookingCopyReady(false, false, 'main'), 'switch off is never blocked');
  assert.doesNotThrow(() => assertBookingCopyReady(true, false, undefined), 'local builds are not blocked');
  assert.throws(() => assertBookingCopyReady(true, true, 'main', false), /privacy paragraph/, 'unapproved privacy wording also blocks Production');
});

test('Turnstile hosts are added to the CSP only when the switch is on and a site key is set', () => {
  assert.deepEqual(booking.sources({}), {});
  assert.deepEqual(booking.sources({ PUBLIC_FEATURE_BOOKING: 'true' }), {});
  assert.deepEqual(booking.sources({ PUBLIC_FEATURE_BOOKING: 'yes', PUBLIC_TURNSTILE_SITE_KEY: 'k' }), {});
  const on = booking.sources({ PUBLIC_FEATURE_BOOKING: 'true', PUBLIC_TURNSTILE_SITE_KEY: 'k' });
  assert.deepEqual(on['script-src'], ['https://challenges.cloudflare.com']);
  assert.deepEqual(on['frame-src'], [`'self'`, 'https://challenges.cloudflare.com']);
});

test('the page and the server use the same email rule, and a plus tag passes both', () => {
  const src = readFileSync(new URL('../../src/scripts/booking.ts', import.meta.url), 'utf8');
  const m = /if \(!(\/\^.*?\$\/)\.test\(S\.email\)/.exec(src);
  assert.ok(m, 'found the page check');
  assert.equal(m![1], String(EMAIL_PATTERN), 'the page rule is the server rule');
  for (const e of ['rstennett+x@example.invalid', 'first.last+tag@example.invalid']) assert.ok(EMAIL_PATTERN.test(e), e);
  for (const e of ['no-at-sign.example.invalid', 'a b@example.invalid', 'a@b', 'a@example.invalid, b@example.invalid']) assert.ok(!EMAIL_PATTERN.test(e), e);
});

test('a landing label can change the booking page: cx shows no normal price and no Government tips, the others are unchanged', () => {
  assert.deepEqual(Object.keys(BOOKING_SOURCES).filter((label) => BOOKING_SOURCES[label].page), ['cx']);
  const cx = BOOKING_SOURCES.cx.page!;
  assert.equal(cx.hideNormalPrice && cx.hideGovernmentTips, true);
  assert.ok(!/\$|300|normally/.test(cx.intro + BOOKING_COPY.promo.bodyNoPrice), 'no price in the words that replace it');
  assert.match(BOOKING_COPY.promo.bodyNoPrice, /promotional free call/);
  const src = readFileSync(new URL('../../src/scripts/booking.ts', import.meta.url), 'utf8');
  assert.match(src, /const view = from \? views\[from\] : undefined;/, 'only a listed label picks a view');
  const page = readFileSync(new URL('../../src/pages/book-a-call.astro', import.meta.url), 'utf8');
  for (const id of ['bk-intro', 'bk-gov-tips']) assert.ok(page.includes(`'${id}'`) && src.includes(`'${id}'`), id);
});
