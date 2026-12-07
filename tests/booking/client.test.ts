import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTrackSink, track } from '../../src/lib/track.ts';
import { assertBookingCopyReady } from '../../src/data/bookingCopy.ts';
import { bookingQuestionsAreFinal } from '../../src/data/bookingQuestions.ts';
import booking from '../../src/headers/booking.ts';
import { knownSource } from '../../src/data/bookingSources.ts';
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
