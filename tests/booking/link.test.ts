import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { bookingLinkFor, isBookingPage, resolveCtaHref } from '../../src/lib/bookingLink.ts';

const GOOGLE = 'https://calendar.app.google/example';

test('switch off: the Google link in a new tab. Switch on: the booking page in the same tab', () => {
  assert.deepEqual(bookingLinkFor(false, GOOGLE), { href: GOOGLE, target: '_blank', rel: 'noopener' });
  assert.deepEqual(bookingLinkFor(true, GOOGLE), { href: '/book-a-call/' });
});

test('a landing button written with the booking page follows the switch; everything else is left alone', () => {
  const written = '/book-a-call/?from=post-quantum';
  assert.equal(resolveCtaHref(written, true, GOOGLE), written, 'on: as written, the ?from= label is kept');
  assert.equal(resolveCtaHref(written, false, GOOGLE), GOOGLE, 'off: never the half-set-up page');
  for (const same of ['/book-a-call/', '/book-a-call', '/book-a-call?from=x', '/book-a-call/#top']) {
    assert.equal(isBookingPage(same), true, same);
    assert.equal(resolveCtaHref(same, false, GOOGLE), GOOGLE, same);
  }
  for (const other of ['/scorecards/x/', '/book-a-callback/', '/services/', 'https://example.com/book-a-call/']) {
    assert.equal(isBookingPage(other), false, other);
    for (const on of [true, false]) assert.equal(resolveCtaHref(other, on, GOOGLE), other, `${other} (${on})`);
  }
});

const SRC = new URL('../../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(astro|ts|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

test('no button is wired straight to the booking page or to Google: every one goes through the switch', () => {
  // These files may name the booking page or the Google link on purpose: the switch itself, the booking page, the booking flow, and a plain text link.
  const allowed = new Set([
    'lib/bookingLink.ts', 'site.ts', 'components/landing/LandingPage.astro', 'pages/book-a-call.astro',
    'scripts/booking.ts', 'scripts/scorecard-pdf.ts', 'pages/scorecards/[slug].astro',
  ]);
  const list = files(SRC);
  assert.ok(list.length > 30, `the guard found ${list.length} source files: the path is wrong`);
  const bad: string[] = [];
  for (const file of list) {
    const rel = file.replace(/\\/g, '/').slice(SRC.replace(/\\/g, '/').length);
    if (allowed.has(rel) || rel.startsWith('components/booking/') || rel.startsWith('data/booking')) continue;
    const text = readFileSync(file, 'utf8');
    if (/href=["'{`]\/book-a-call/.test(text)) bad.push(`${rel}: link to /book-a-call/ written by hand`);
    if (/bookingUrl|calendar\.app\.google|calendar\.google\.com/.test(text)) bad.push(`${rel}: Google link used directly`);
  }
  assert.deepEqual(bad, [], 'use <a {...BOOKING_LINK}> from src/site.ts');
});

test('every "Book a call" button file uses BOOKING_LINK, and the landing button resolves through the switch', () => {
  const read = (p: string) => readFileSync(new URL(`../../src/${p}`, import.meta.url), 'utf8');
  for (const p of ['components/Header.astro', 'components/Footer.astro', 'components/CtaBand.astro', 'pages/index.astro', 'pages/services/[slug].astro', 'pages/how-we-work.astro', 'pages/fr/index.astro', 'scripts/scorecard.ts']) {
    assert.match(read(p), /\{\.\.\.BOOKING_LINK\}|BOOKING_LINK\./, `${p} uses BOOKING_LINK`);
  }
  const landing = read('components/landing/LandingPage.astro');
  assert.match(landing, /resolveCtaHref\(writtenHref, BOOKING_ON, SITE\.bookingUrl\)/);
  assert.equal((landing.match(/href=\{ctaHref\}/g) || []).length, 3, 'all three landing buttons use the resolved address');
  assert.equal((landing.match(/target=\{external \? "_blank" : undefined\}/g) || []).length, 3, 'external links still open in a new tab');
  assert.match(read('site.ts'), /BOOKING_ON = import\.meta\.env\.PUBLIC_FEATURE_BOOKING === 'true'/, 'literal comparison, like book-a-call.astro');
});

test('the landing pages are written with the booking page, so switching on needs no content change', () => {
  const dir = new URL('../../src/content/landing/', import.meta.url);
  const names = readdirSync(dir).filter((n) => n.endsWith('.md'));
  assert.ok(names.length > 0);
  const cert = readFileSync(new URL('certificate-readiness.md', dir), 'utf8');
  assert.match(cert, /^ctaHref: \/book-a-call\/\?from=post-quantum\s*$/m);
  assert.doesNotMatch(readFileSync(new URL('../../src/content-types/landing.ts', import.meta.url), 'utf8'), /default\(SITE\.bookingUrl\)/, 'the schema default is not the Google link');
});
