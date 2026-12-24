// A booking changed by hand on the calendar: deleted, moved, or Google not answering. Run with: npm run test:booking
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../../functions/api/booking/create.ts';
import { onRequestGet as slotsGet } from '../../functions/api/booking/slots.ts';
import { clearGoogleCaches } from '../../functions/_lib/booking/google.ts';
import { baseEnv, fakeWorld, makeDb, ORIGIN, post, type FakeWorld } from './helpers.ts';

const NOW = Date.parse('2026-12-07T15:00:00Z'); // Monday 10:00 in Toronto
const SLOT = '2026-12-09T14:00:00.000Z'; // Wednesday 09:00 in Toronto
const LATER = '2026-12-09T18:00:00.000Z'; // Wednesday 13:00
const OTHER = '2026-12-09T20:00:00.000Z'; // Wednesday 15:00

let ctx: Awaited<ReturnType<typeof makeDb>>;
let world: FakeWorld;
before(async () => { ctx = await makeDb(); });
after(async () => { world?.restore(); await ctx.dispose(); });
beforeEach(async () => {
  await ctx.db.prepare('DELETE FROM bookings').run();
  world?.restore();
  world = fakeWorld(NOW);
});

const env = () => baseEnv(ctx.db);
let visitor = 0;
async function book(slot: string) {
  visitor += 1;
  const res = await onRequestPost({
    request: post('/api/booking/create', {
      name: 'Test Person', email: `p${visitor}@example.invalid`, company: '', slot, ackPromo: true, turnstileToken: 'dummy-token', retryKey: `test-retry-key-${String(visitor).padStart(16, '0')}`,
      answers: { issue: 'Our phone system keeps dropping calls.' },
    }, { 'CF-Connecting-IP': `203.0.113.${visitor % 250}` }),
    env: env(),
  });
  return { status: res.status, body: (await res.json()) as any };
}
async function openStarts(): Promise<string[]> {
  clearGoogleCaches();
  const res = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  assert.equal(res.status, 200);
  return ((await res.json()) as any).days.flatMap((d: any) => d.slots);
}
const row = async (id: string) => (await ctx.db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first()) as any;
// Google keeps a deleted event and answers for it with status "cancelled".
const deleteOnCalendar = (id: string) => { world.events.get(id)!.status = 'cancelled'; };
// Google answers with an offset, not with Z.
const moveOnCalendar = (id: string, start: string, end: string) => {
  const ev = world.events.get(id)!;
  ev.body.start = { dateTime: start };
  ev.body.end = { dateTime: end };
};

test('deleted on the calendar: the booking is cancelled and the slot can be booked again', async () => {
  const first = (await book(SLOT)).body;
  const before = await openStarts();
  assert.ok(before.includes(LATER) && !before.includes(SLOT), 'the list reads as expected');
  deleteOnCalendar(first.reference);
  assert.ok((await openStarts()).includes(SLOT), 'the slot is offered again');
  assert.equal((await row(first.reference)).status, 'cancelled');
  assert.equal((await book(SLOT)).status, 200, 'and a new visitor can take it');
});

test('deleted on the calendar, booked before the slot list was read again: the old row does not block', async () => {
  const first = (await book(SLOT)).body;
  deleteOnCalendar(first.reference);
  clearGoogleCaches();
  assert.equal((await book(SLOT)).status, 200);
  assert.equal((await row(first.reference)).status, 'cancelled');
});

test('moved on the calendar: the booking takes the new time, the old slot opens and the new one is blocked', async () => {
  const first = (await book(SLOT)).body;
  moveOnCalendar(first.reference, '2026-12-09T13:00:00-05:00', '2026-12-09T13:30:00-05:00');
  const open = await openStarts();
  assert.ok(open.includes(SLOT), 'old slot open');
  assert.ok(!open.includes(LATER), 'new slot blocked');
  const r = await row(first.reference);
  assert.deepEqual([r.status, r.start_utc, r.end_utc], ['confirmed', LATER, '2026-12-09T18:30:00.000Z']);
  assert.equal((await book(SLOT)).status, 200);
});

test('moved onto a time another booking holds: nothing breaks and that row is left as it was', async () => {
  const a = (await book(SLOT)).body;
  const b = (await book(OTHER)).body;
  moveOnCalendar(a.reference, '2026-12-09T15:00:00-05:00', '2026-12-09T15:30:00-05:00');
  const open = await openStarts();
  assert.ok(!open.includes(OTHER));
  assert.equal((await row(a.reference)).start_utc, SLOT);
  assert.equal((await row(b.reference)).status, 'confirmed');
});

test('an event that is where the booking says costs no extra calendar call', async () => {
  await book(SLOT);
  const before = world.calls.length;
  await openStarts();
  assert.equal(world.calls.slice(before).filter((c) => c.startsWith('GET ') && c.includes('/events/')).length, 0);
});

test('Google answers 410 (gone): the booking is cancelled and the slot opens', async () => {
  const first = (await book(SLOT)).body;
  deleteOnCalendar(first.reference);
  world.eventGetStatus = 410;
  assert.ok((await openStarts()).includes(SLOT));
  assert.equal((await row(first.reference)).status, 'cancelled');
});

for (const [name, breakGoogle] of [
  ['the event lookup answers 500', () => { world.eventGetStatus = 500; }],
  ['the event lookup answers 403', () => { world.eventGetStatus = 403; }],
  ['the event lookup answers 404', () => { world.eventGetStatus = 404; }],
  ['the network fails', () => { world.eventGetThrows = true; }],
  ['the event was changed to all day', () => null],
] as const) {
  test(`Google cannot say (${name}): the booking and its slot are left alone`, async () => {
    const first = (await book(SLOT)).body;
    deleteOnCalendar(first.reference);
    if (name.includes('all day')) {
      const ev = world.events.get(first.reference)!;
      ev.status = 'confirmed';
      ev.body.start = { date: '2026-12-10' };
      ev.body.end = { date: '2026-12-11' };
    }
    breakGoogle();
    assert.ok(!(await openStarts()).includes(SLOT), 'slot stays blocked');
    const r = await row(first.reference);
    assert.deepEqual([r.status, r.start_utc], ['confirmed', SLOT]);
    assert.equal((await book(SLOT)).status, 409);
  });
}

test('free/busy cannot be read: no slots are shown and no booking is changed', async () => {
  const first = (await book(SLOT)).body;
  deleteOnCalendar(first.reference);
  world.failFreeBusy = true;
  clearGoogleCaches();
  const res = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  assert.equal(res.status, 503);
  assert.equal((await row(first.reference)).status, 'confirmed');
});

test('pending rows are never checked or changed', async () => {
  const first = (await book(SLOT)).body;
  await ctx.db.prepare("UPDATE bookings SET status = 'pending' WHERE id = ?").bind(first.reference).run();
  deleteOnCalendar(first.reference);
  await openStarts();
  assert.equal((await row(first.reference)).status, 'pending');
});
