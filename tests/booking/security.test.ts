// Two security fixes: (1) nobody who only knows an email and a slot can learn whether that person booked, and (2) the coded IP
// address is a keyed hash. Dummy values only.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../../functions/api/booking/create.ts';
import { hmacHex, sha256Hex } from '../../functions/_lib/booking/http.ts';
import { baseEnv, fakeWorld, makeDb, post, type FakeWorld } from './helpers.ts';

const NOW = Date.parse('2026-12-07T15:00:00Z'); // Monday 10:00 in Toronto
const SLOT = '2026-12-09T14:00:00.000Z';
const KEY = 'owner-retry-key-aaaaaaaaaaaaaaaa';
const OTHER_KEY = 'someone-elses-key-bbbbbbbbbbbbbbbb';
const IP = '203.0.113.7';

let ctx: Awaited<ReturnType<typeof makeDb>>;
let world: FakeWorld;
before(async () => { ctx = await makeDb(); });
after(async () => { await ctx.dispose(); });
beforeEach(async () => {
  await ctx.db.prepare('DELETE FROM bookings').run();
  world?.restore();
  world = fakeWorld(NOW);
});

const form = (over: Record<string, unknown> = {}) => ({
  name: 'Test Person', email: 'victim.person@example.invalid', company: '', slot: SLOT, ackPromo: true, turnstileToken: 'dummy-token', retryKey: KEY,
  answers: { business: 'We run a small clinic.', topic: 'Not sure yet', goal: '' }, ...over,
});
const env = (extra = {}) => baseEnv(ctx.db, extra);
const create = (body: unknown, e = env(), headers: Record<string, string> = {}) => onRequestPost({ request: post('/api/booking/create', body, headers), env: e });
const rows = async () => (await ctx.db.prepare('SELECT * FROM bookings ORDER BY created_at').all()).results as any[];
const eventReads = () => world.calls.filter((c) => c.startsWith('GET ') && c.includes('/events/'));

// What a stranger must never receive.
function assertNoBookingData(text: string, reference: string) {
  for (const needle of ['meetUrl', 'meet.example', 'reference', reference, SLOT, '"replay"', '"status":"confirmed"']) {
    assert.ok(!text.includes(needle), `the answer must not contain ${needle}: ${text}`);
  }
}

test('the owner of a booking can still repeat the request with its key, even when a new Turnstile check would fail', async () => {
  const first = await create(form());
  assert.equal(first.status, 200);
  const original = (await first.json()) as any;
  world.turnstile = 'fail';
  const again = await create(form());
  assert.equal(again.status, 200);
  const out = (await again.json()) as any;
  assert.deepEqual([out.replay, out.reference, out.start], [true, original.reference, SLOT]);
  assert.equal((await rows()).length, 1);
});

test('LEAK CLOSED: knowing the email and the slot is not enough to read a confirmed booking', async () => {
  const first = await create(form());
  const reference = ((await first.json()) as any).reference as string;
  assert.ok(reference);
  const callsBefore = world.calls.length;

  // A stranger asks with the right email and slot but without the key (a different one), and Turnstile fails.
  world.turnstile = 'fail';
  const failed = await create(form({ retryKey: OTHER_KEY }));
  assert.notEqual(failed.status, 200);
  assertNoBookingData(await failed.text(), reference);

  // The same stranger passes Turnstile (a bot that solves it). Still no booking data: just "that time is not available".
  world.turnstile = 'pass';
  const passed = await create(form({ retryKey: OTHER_KEY }));
  assert.equal(passed.status, 409);
  const text = await passed.text();
  assertNoBookingData(text, reference);
  assert.deepEqual(JSON.parse(text), { ok: false, error: 'slot_unavailable' });

  assert.equal((await rows()).length, 1, 'the stranger created no booking');
  assert.equal(eventReads().length, 0, 'no lookup of the owner\'s calendar event was made for the stranger');
  assert.ok(world.calls.length >= callsBefore);
});

test('LEAK CLOSED for an unfinished booking too: the calendar probe needs the key', async () => {
  world.failAfterCreate = true; // Google made the event, then lost the answer: the row is left failed, the event exists
  const first = await create(form());
  assert.equal(first.status, 502);
  world.failAfterCreate = false;
  world.turnstile = 'fail';
  const stranger = await create(form({ retryKey: OTHER_KEY }));
  assert.notEqual(stranger.status, 200);
  assertNoBookingData(await stranger.text(), 'hcb');
  assert.equal(eventReads().length, 0, 'no event lookup for a caller without the key');
  assert.equal(world.sent.length, 0, 'no email was triggered by the stranger');
  // The owner's own retry (same key) still repairs the booking.
  const owner = await create(form());
  assert.equal(owner.status, 200);
  assert.equal(((await owner.json()) as any).replay, true);
});

test('a request without a usable retry key is refused with no booking data', async () => {
  await create(form());
  for (const bad of [undefined, '', 'short', 'has spaces in it aaaaaaaaaaaaaaaa', 'x'.repeat(65), 12345]) {
    const res = await create(form({ retryKey: bad }));
    assert.equal(res.status, 400);
    const out = (await res.json()) as any;
    assert.deepEqual(Object.keys(out.fields), ['retryKey']);
    assert.ok(!JSON.stringify(out).includes('meet'));
  }
});

test('different keys are different bookings: the same slot still cannot be booked twice', async () => {
  assert.equal((await create(form())).status, 200);
  const second = await create(form({ retryKey: OTHER_KEY }));
  assert.equal(second.status, 409);
  assert.equal((await rows()).filter((r) => r.status === 'confirmed').length, 1);
});

// --- keyed IP hash ------------------------------------------------------------------------------------------------

test('the coded IP is an HMAC with the secret, not a plain hash', async () => {
  assert.equal((await create(form())).status, 200);
  const [row] = await rows();
  assert.equal(row.ip_hash, await hmacHex('dummy-ip-secret-for-tests-only', `hci-bookings-ip:${IP}`));
  assert.notEqual(row.ip_hash, await sha256Hex(`hci-bookings:${IP}`), 'not the old unkeyed hash');
  assert.notEqual(row.ip_hash, await sha256Hex(`hci-bookings-ip:${IP}`), 'not an unkeyed hash of the same text');
});

test('a different secret gives a different coded IP, and the same secret the same one', async () => {
  const a = await hmacHex('first-dummy-secret-0123456789', IP);
  assert.equal(a, await hmacHex('first-dummy-secret-0123456789', IP));
  assert.notEqual(a, await hmacHex('second-dummy-secret-012345678', IP));
});

test('no secret, or one that is too short: no IP is stored, the per-IP limit is off, and booking still works', async () => {
  for (const secret of [undefined, '', '   ', 'too-short']) {
    await ctx.db.prepare('DELETE FROM bookings').run();
    world.events.clear();
    const res = await create(form(), env({ BOOKING_IP_SECRET: secret }));
    assert.equal(res.status, 200, `secret ${JSON.stringify(secret)}`);
    const [row] = await rows();
    assert.equal(row.ip_hash, null);
  }
});

test('with the secret set the per-IP limit still works', async () => {
  const e = env();
  const slots = ['2026-12-09T14:00:00.000Z', '2026-12-09T14:30:00.000Z', '2026-12-09T15:00:00.000Z', '2026-12-09T15:30:00.000Z', '2026-12-09T16:00:00.000Z', '2026-12-09T16:30:00.000Z'];
  const statuses: number[] = [];
  for (const [i, slot] of slots.entries()) statuses.push((await create(form({ slot, email: `p${i}@example.invalid`, retryKey: `key-number-${i}-aaaaaaaaaaaaaaaa` }), e)).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
});
