import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKING } from '../../functions/_lib/booking/config.ts';
import { generateSlots, groupByDate, isOfferedStart, localParts, overlapsBusy, zonedWallToUtc } from '../../functions/_lib/booking/time.ts';
import { bookingId, EVENT_ID_PATTERN } from '../../functions/_lib/booking/eventId.ts';

const rules = { ...BOOKING, noticeHours: 0, horizonBusinessDays: 10 };
const iso = (s: { start: number }) => new Date(s.start).toISOString();

test('Toronto is behind UTC: a UTC-midnight start still lists that local day and the last one', () => {
  // 2026-12-07 00:00Z is Sunday evening in Toronto (19:00 on the 6th). Today is Sunday the 6th, so the 10th business day after today is Friday the 18th.
  const now = Date.parse('2026-12-07T00:00:00Z');
  const days = groupByDate(generateSlots(now, rules));
  const dates = days.map((d) => d.date);
  assert.equal(new Set(dates).size, dates.length, 'no local day listed twice');
  assert.deepEqual(dates.slice(0, 3), ['2026-12-07', '2026-12-08', '2026-12-09']);
  assert.equal(dates.at(-1), '2026-12-18', 'last weekday inside the range is present (Friday the 18th)');
  assert.ok(days.every((d) => d.slots.length === 16), 'a full day has 16 half-hour starts, 9:00 to 16:30');
});

test('fall clock change (Nov 1 2026): EDT before, EST after, weekend skipped, 9 a.m. local both sides', () => {
  const now = Date.parse('2026-10-29T12:00:00Z');
  const slots = generateSlots(now, { ...rules, horizonBusinessDays: 5 });
  const fri = slots.filter((s) => s.date === '2026-10-30');
  const mon = slots.filter((s) => s.date === '2026-11-02');
  assert.equal(iso(fri[0]), '2026-10-30T13:00:00.000Z'); // 09:00 EDT (UTC-4)
  assert.equal(iso(fri.at(-1)!), '2026-10-30T20:30:00.000Z'); // 16:30 EDT
  assert.equal(iso(mon[0]), '2026-11-02T14:00:00.000Z'); // 09:00 EST (UTC-5)
  assert.equal(iso(mon.at(-1)!), '2026-11-02T21:30:00.000Z'); // 16:30 EST
  assert.equal(slots.filter((s) => s.date === '2026-10-31' || s.date === '2026-11-01').length, 0);
});

test('spring clock change (Mar 8 2026): EST before, EDT after', () => {
  const now = Date.parse('2026-03-05T12:00:00Z');
  const slots = generateSlots(now, { ...rules, horizonBusinessDays: 5 });
  const fri = slots.filter((s) => s.date === '2026-03-06');
  const mon = slots.filter((s) => s.date === '2026-03-09');
  assert.equal(iso(fri[0]), '2026-03-06T14:00:00.000Z'); // 09:00 EST
  assert.equal(iso(mon[0]), '2026-03-09T13:00:00.000Z'); // 09:00 EDT
});

test('a clock change INSIDE working hours takes the slow path and still reads right on the wall clock', () => {
  // Hours are wall-clock hours, so a midnight-to-midnight window has 24 starts even on the 25 hour day.
  const r = { ...rules, timeZone: 'America/Los_Angeles', startHour: 0, endHour: 24, weekdaysOnly: false, slotMinutes: 60 };
  const fall = generateSlots(Date.parse('2026-11-01T00:00:00Z'), { ...r, horizonBusinessDays: 3 }).filter((s) => s.date === '2026-11-01');
  assert.equal(fall.length, 24);
  assert.deepEqual(fall.map((s) => localParts(s.start, r.timeZone).hour), Array.from({ length: 24 }, (_, h) => h));
  assert.equal(new Set(fall.map((s) => s.start)).size, 24);
  const spring = generateSlots(Date.parse('2026-03-08T00:00:00Z'), { ...r, horizonBusinessDays: 3 }).filter((s) => s.date === '2026-03-08');
  const hours = spring.map((s) => localParts(s.start, r.timeZone).hour);
  assert.ok(hours.includes(1) && hours.includes(3) && hours.includes(23), 'hours either side of the gap read correctly');
});

test('notice period and horizon bound the list', () => {
  const now = Date.parse('2026-12-07T15:00:00Z'); // Mon 10:00 Toronto
  const slots = generateSlots(now, { ...rules, noticeHours: 4 });
  assert.equal(iso(slots[0]), '2026-12-07T19:00:00.000Z'); // 14:00 local, exactly four hours ahead
  assert.ok(isOfferedStart(Date.parse('2026-12-07T19:00:00Z'), now, { ...rules, noticeHours: 4 }));
  assert.ok(!isOfferedStart(Date.parse('2026-12-07T18:30:00Z'), now, { ...rules, noticeHours: 4 }), 'inside the notice period');
  assert.ok(!isOfferedStart(Date.parse('2026-12-09T14:15:00Z'), now, rules), 'off the half-hour grid');
  assert.ok(!isOfferedStart(Date.parse('2026-12-12T15:00:00Z'), now, rules), 'a Saturday');
  assert.ok(!isOfferedStart(Date.parse('2026-12-09T22:00:00Z'), now, rules), '17:00 local is after the last start');
});

// The owner's rules (2026-12-07), checked with the shipped settings: 8 hours notice, 10 business days ahead.
const first = (localNow: string) => new Date(generateSlots(Date.parse(localNow), BOOKING)[0].start).toISOString();

test('owner rule: at 2 p.m. the first time offered is 9:00 the next business day', () => {
  assert.equal(first('2026-12-08T19:00:00Z'), '2026-12-09T14:00:00.000Z'); // Tue 14:00 -> Wed 09:00
  assert.equal(first('2026-12-11T19:00:00Z'), '2026-12-14T14:00:00.000Z'); // Fri 14:00 -> Mon 09:00
  assert.equal(first('2026-12-12T15:00:00Z'), '2026-12-14T14:00:00.000Z'); // Sat 10:00 -> Mon 09:00
  assert.equal(first('2026-12-08T14:30:00Z'), '2026-12-09T14:00:00.000Z'); // Tue 09:30: under 8 hours left today -> Wed 09:00
});

test('owner rule: with 8 or more hours left in the business day, the first time is 8 hours from now', () => {
  assert.equal(first('2026-12-08T13:00:00Z'), '2026-12-08T21:00:00.000Z'); // Tue 08:00 -> Tue 16:00
  assert.equal(first('2026-12-08T06:00:00Z'), '2026-12-08T14:00:00.000Z'); // Tue 01:00 -> Tue 09:00
});

test('owner rule: the last bookable day is the 10th business day after today', () => {
  const last = (localNow: string) => generateSlots(Date.parse(localNow), BOOKING).at(-1)!.date;
  assert.equal(last('2026-12-07T15:00:00Z'), '2026-12-21'); // Mon 7th -> Mon 21st
  assert.equal(last('2026-12-09T15:00:00Z'), '2026-12-23'); // Wed 9th -> Wed 23rd
  assert.equal(last('2026-12-12T15:00:00Z'), '2026-12-25'); // Sat 12th -> Fri 25th (holidays are not skipped; the calendar decides)
  const lastDay = generateSlots(Date.parse('2026-12-07T15:00:00Z'), BOOKING).filter((s) => s.date === '2026-12-21');
  assert.equal(lastDay.length, 16, 'the whole last day is offered, 9:00 to 16:30');
});

test('wall time to UTC and back agree around the changes', () => {
  assert.equal(new Date(zonedWallToUtc(2026, 11, 1, 12, 0, 'America/Toronto')).toISOString(), '2026-11-01T17:00:00.000Z');
  assert.equal(new Date(zonedWallToUtc(2026, 7, 1, 12, 0, 'America/Toronto')).toISOString(), '2026-07-01T16:00:00.000Z');
  const p = localParts(Date.parse('2026-11-01T05:30:00Z'), 'America/Toronto');
  assert.deepEqual([p.year, p.month, p.day, p.hour, p.minute], [2026, 11, 1, 1, 30]);
});

test('busy overlap with and without a buffer', () => {
  const busy = [{ start: Date.parse('2026-12-09T15:00:00Z'), end: Date.parse('2026-12-09T16:00:00Z') }];
  const at = (t: string) => Date.parse(`2026-12-09T${t}:00Z`);
  assert.ok(overlapsBusy(at('15:30'), at('16:00'), busy, 0));
  assert.ok(!overlapsBusy(at('14:30'), at('15:00'), busy, 0), 'back to back is allowed with no buffer');
  assert.ok(overlapsBusy(at('14:30'), at('15:00'), busy, 900_000), 'a 15 minute buffer blocks it');
  assert.ok(overlapsBusy(at('16:00'), at('16:30'), busy, 1_800_000), 'the 30 minute break blocks the slot straight after');
  assert.ok(!overlapsBusy(at('16:30'), at('17:00'), busy, 1_800_000), 'and frees the one after that');
});

test('booking id is Google-safe, stable, and differs by person and by slot', async () => {
  const a = await bookingId('a@example.invalid', '2026-12-09T14:00:00.000Z', 'key-aaaaaaaaaaaaaaaaaaaa1');
  assert.match(a, EVENT_ID_PATTERN);
  assert.equal(a, await bookingId('a@example.invalid', '2026-12-09T14:00:00.000Z', 'key-aaaaaaaaaaaaaaaaaaaa1'));
  assert.notEqual(a, await bookingId('b@example.invalid', '2026-12-09T14:00:00.000Z', 'key-aaaaaaaaaaaaaaaaaaaa1'));
  assert.notEqual(a, await bookingId('a@example.invalid', '2026-12-09T14:30:00.000Z', 'key-aaaaaaaaaaaaaaaaaaaa1'));
  assert.notEqual(a, await bookingId('a@example.invalid', '2026-12-09T14:00:00.000Z', 'key-bbbbbbbbbbbbbbbbbbbb2'), 'a different key is a different booking');
  assert.ok(a.length >= 5 && a.length <= 1024);
  for (let i = 0; i < 200; i += 1) assert.match(await bookingId(`user${i}@example.invalid`, '2026-12-09T14:00:00.000Z', `key-${i}-aaaaaaaaaaaaaaaaaaaa`), EVENT_ID_PATTERN);
});
