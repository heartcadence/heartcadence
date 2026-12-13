// The bookings table lives in the scorecard database, and D1 has no table-level permissions. This test is the guard that
// booking code and booking migrations never name the scorecard table, so booking keeps to its own table (repo rule: a
// feature never uses another feature's table). It catches a mistake in review; it does not enforce anything at run time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const BOOKING_SOURCES = [
  'functions/_lib/booking',
  'functions/api/booking',
  'migrations/booking',
  'src/components/booking',
  'src/scripts/booking.ts',
  'src/data/bookingCopy.ts',
  'src/data/bookingQuestions.ts',
  'src/data/bookingSources.ts',
  'src/data/bookingTags.ts',
  'src/headers/booking.ts',
];
// Words that would mean booking code reaches into the scorecard feature's data.
// A bare DB is the scorecard binding; BOOKING_DB does not match, because the underscore is part of the word.
const FORBIDDEN = /\bsubmissions\b|\bDB\b/;

function files(rel: string): string[] {
  const abs = join(ROOT, rel);
  if (statSync(abs).isFile()) return [abs];
  return readdirSync(abs).flatMap((name) => files(join(rel, name)));
}

test('booking code and booking migrations never name the scorecard table or the scorecard binding', () => {
  const checked = BOOKING_SOURCES.flatMap(files);
  assert.ok(checked.length >= 15, `expected the booking sources, found ${checked.length} files`);
  const offenders = checked.filter((f) => FORBIDDEN.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, [], 'booking must use only its own table (bookings) and its own binding (BOOKING_DB)');
});

test('the guard itself works: it would catch a booking query on the scorecard table', () => {
  assert.ok(FORBIDDEN.test("db.prepare('SELECT * FROM submissions')"));
  assert.ok(FORBIDDEN.test('const db = env.DB;'));
  assert.ok(!FORBIDDEN.test("db.prepare('SELECT * FROM bookings')"));
  assert.ok(FORBIDDEN.test('const { DB } = env;'));
  assert.ok(FORBIDDEN.test("env['DB']"));
  assert.ok(!FORBIDDEN.test('env.BOOKING_DB'));
});
