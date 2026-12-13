import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequest as createAny } from '../../functions/api/booking/create.ts';
import { onRequestGet as slotsGet } from '../../functions/api/booking/slots.ts';
import { cleanUp } from '../../functions/_lib/booking/db.ts';
import { EVENT_ID_PATTERN } from '../../functions/_lib/booking/eventId.ts';
import { baseEnv, fakeWorld, makeDb, ORIGIN, post, type FakeWorld } from './helpers.ts';

const NOW = Date.parse('2026-12-07T15:00:00Z'); // Monday 10:00 in Toronto
const SLOT = '2026-12-09T14:00:00.000Z'; // Wednesday 09:00 in Toronto
const SLOT2 = '2026-12-09T14:30:00.000Z';
const SLOT3 = '2026-12-09T15:00:00.000Z';
const SLOT4 = '2026-12-09T15:30:00.000Z';
// One call an hour, so the 30 minute break never blocks the next one.
const HOURLY = ['14', '15', '16', '17', '18', '19'].map((h) => `2026-12-09T${h}:00:00.000Z`);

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
  name: 'Test Person', email: 'Test.Person@Example.invalid', company: 'Test Co', slot: SLOT, ackPromo: true, turnstileToken: 'dummy-token', retryKey: 'test-retry-key-aaaaaaaaaaaaaaaa',
  answers: { issue: 'Our phone system keeps dropping calls.' }, ...over,
});
const env = (extra = {}) => baseEnv(ctx.db, extra);
const create = (body: unknown, e = env(), headers: Record<string, string> = {}) => onRequestPost({ request: post('/api/booking/create', body, headers), env: e });
const rows = async () => (await ctx.db.prepare('SELECT * FROM bookings ORDER BY created_at').all()).results as any[];

test('happy path: event on the calendar, row confirmed, both emails sent, answer carries what the page needs', async () => {
  const res = await create(form());
  assert.equal(res.status, 200);
  const out = await res.json() as any;
  assert.deepEqual([out.ok, out.status, out.start, out.end, out.timeZone, out.replay, out.emailed], [true, 'confirmed', SLOT, '2026-12-09T14:30:00.000Z', 'America/Toronto', false, true]);
  assert.match(out.reference, EVENT_ID_PATTERN);
  assert.match(out.meetUrl, /^https:\/\/meet\./);
  const [row] = await rows();
  assert.equal(row.status, 'confirmed'); assert.equal(row.id, out.reference); assert.equal(row.email_norm, 'test.person@example.invalid'); assert.equal(row.emailed, 1);
  assert.equal(row.promo_ack, 1);
  assert.deepEqual(JSON.parse(row.answers_json), { issue: 'Our phone system keeps dropping calls.' }, 'no landing label stored for a direct visitor');
  const ev = world.events.get(out.reference)!.body;
  assert.equal(ev.start.timeZone, 'America/Toronto'); assert.equal(ev.attendees[0].email, 'Test.Person@Example.invalid'); assert.equal(ev.guestsCanSeeOtherGuests, false);
  assert.equal(world.sent.length, 2);
  const [toVisitor, toOwner] = world.sent;
  assert.equal(toVisitor.to, 'Test.Person@Example.invalid'); assert.equal(toOwner.to, 'notify@example.invalid');
  assert.match(toVisitor.text, /Wednesday, December 9, 2026, 9:00 a\.m\. to 9:30 a\.m\. Eastern Time/);
  assert.match(toVisitor.text, /Video link: https:\/\/meet\./);
  for (const m of world.sent) { assert.ok(!/[\u2014!]/.test(m.text + m.subject), 'no em dash and no exclamation mark'); }
  assert.match(toOwner.text, /Booking reference: hcb/);
});

test('replay: the same booking sent again returns the stored answer and does nothing else', async () => {
  const first = await (await create(form())).json() as any;
  const callsAfterFirst = world.calls.length; const sentAfterFirst = world.sent.length;
  world.turnstile = 'fail'; // a spent token must not matter for a replay
  const res = await create(form({ turnstileToken: 'already-spent', email: 'test.person@EXAMPLE.invalid' }));
  const again = await res.json() as any;
  assert.equal(res.status, 200); assert.equal(again.replay, true); assert.equal(again.reference, first.reference);
  assert.equal(world.calls.length, callsAfterFirst, 'no call to Google, Gmail or Turnstile');
  assert.equal(world.sent.length, sentAfterFirst); assert.equal((await rows()).length, 1); assert.equal(world.events.size, 1);
});

test('replay still works when the slot has since fallen inside the notice period', async () => {
  const first = await (await create(form({ slot: '2026-12-08T14:00:00.000Z' }))).json() as any; // Tuesday 09:00, the first time offered
  assert.equal(first.ok, true);
  world.restore(); world = fakeWorld(Date.parse('2026-12-08T13:00:00Z')); // Tuesday 08:00: now inside the notice period
  const again = await (await create(form({ slot: '2026-12-08T14:00:00.000Z' }))).json() as any;
  assert.equal(again.replay, true);
});

test('two visitors, one slot, pressed at once: exactly one wins and the other gets 409', async () => {
  world.insertDelayMs = 30;
  const [a, b] = await Promise.all([create(form({ email: 'a@example.invalid' })), create(form({ email: 'b@example.invalid' }))]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const loser = (a.status === 409 ? a : b);
  assert.equal(((await loser.json()) as any).error, 'slot_unavailable');
  assert.equal(world.events.size, 1);
  const r = await rows(); assert.equal(r.filter((x) => x.status === 'confirmed').length, 1);
});

test('five visitors at once on one slot: one winner, no duplicate events', async () => {
  world.insertDelayMs = 20;
  const all = await Promise.all([1, 2, 3, 4, 5].map((n) => create(form({ email: `p${n}@example.invalid` }, ), env(), { 'CF-Connecting-IP': `203.0.113.${n}` })));
  assert.equal(all.filter((r) => r.status === 200).length, 1);
  assert.equal(all.filter((r) => r.status === 409).length, 4);
  assert.equal(world.events.size, 1);
});

test('the same visitor double-submitting: one event, never two', async () => {
  world.insertDelayMs = 30;
  const [a, b] = await Promise.all([create(form()), create(form())]);
  assert.ok([a.status, b.status].every((s) => s === 200 || s === 409));
  assert.equal(world.events.size, 1);
  assert.equal(world.sent.length, 2, 'one pair of emails');
  const retry = await (await create(form())).json() as any;
  assert.equal(retry.replay, true);
});

test('Google failing after the claim frees the slot, and the same person can retry', async () => {
  world.failCalendarInsert = true;
  const res = await create(form());
  assert.equal(res.status, 502); assert.equal(((await res.json()) as any).error, 'calendar_unavailable');
  assert.equal((await rows())[0].status, 'failed');
  world.failCalendarInsert = false;
  const other = await create(form({ email: 'other@example.invalid' })); // a different visitor can take the slot
  assert.equal(other.status, 200);
  await ctx.db.prepare('DELETE FROM bookings').run(); world.events.clear();
  world.failCalendarInsert = true; await create(form()); world.failCalendarInsert = false;
  const retry = await create(form()); // same person, same slot, new attempt
  assert.equal(retry.status, 200);
  assert.equal((await rows()).length, 1, 'the failed row was reused, not duplicated');
});

test('an earlier attempt already made the Google event: a 409 from Google counts as success', async () => {
  const first = await (await create(form())).json() as any;
  await ctx.db.prepare("UPDATE bookings SET status = 'failed'").run(); // as if the confirm step never recorded
  const res = await create(form());
  assert.equal(res.status, 200); assert.equal(((await res.json()) as any).reference, first.reference);
  assert.equal(world.events.size, 1);
});

test('Google made the event then answered 500: the retry finds the event and confirms it, one event, one visitor email', async () => {
  world.failAfterCreate = true;
  const first = await create(form());
  assert.equal(first.status, 502);
  assert.equal(world.events.size, 1, 'Google did keep the event');
  world.failAfterCreate = false;
  const sent = world.sent.length;
  const res = await create(form());
  assert.equal(res.status, 200, 'not refused as "someone else took it"');
  assert.equal((await rows())[0].status, 'confirmed');
  assert.equal(world.events.size, 1);
  assert.ok(world.sent.length > sent, 'the confirmation email goes out on the repaired booking');
  const again = await create(form());
  assert.equal(((await again.json()) as any).replay, true);
});

test('the Function stopped before the confirmed mark (row still pending, event exists): a retry confirms at once', async () => {
  const first = await (await create(form())).json() as any;
  await ctx.db.prepare("UPDATE bookings SET status = 'pending', emailed = 1").run();
  const sent = world.sent.length;
  const res = await create(form());
  assert.equal(res.status, 200); assert.equal(((await res.json()) as any).reference, first.reference);
  assert.equal(world.sent.length, sent, 'emails were already sent, so none are repeated');
  assert.equal((await rows())[0].status, 'confirmed');
});

test('two overlapping retries of one unfinished booking: both get 200, exactly one visitor email', async () => {
  const first = await (await create(form())).json() as any;
  await ctx.db.prepare("UPDATE bookings SET status = 'pending', emailed = 0").run();
  const before = world.sent.filter((m) => m.to === 'Test.Person@Example.invalid').length;
  const [a, b] = await Promise.all([create(form()), create(form())]);
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal(((await a.json()) as any).reference, first.reference);
  assert.equal(world.sent.filter((m) => m.to === 'Test.Person@Example.invalid').length - before, 1);
});

test('reactivating a failed row while another visitor holds the slot is 409 slot_unavailable, not "in progress"', async () => {
  await create(form());
  await ctx.db.prepare("UPDATE bookings SET status = 'failed'").run();
  world.events.clear();
  const failedId = (await rows())[0].id;
  await ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('other','${new Date(NOW - 10_000).toISOString()}','x','${SLOT}','x','pending','n','e','b@example.invalid')`).run();
  const res = await create(form());
  assert.equal(res.status, 409);
  assert.equal(((await res.json()) as any).error, 'slot_unavailable');
  assert.equal((await rows()).find((r) => r.id === failedId).status, 'failed');
});

test('a Google event that was deleted on the calendar is not revived: 409 and the slot stays closed to this person', async () => {
  const first = await (await create(form())).json() as any;
  world.events.get(first.reference)!.status = 'cancelled';
  await ctx.db.prepare("UPDATE bookings SET status = 'cancelled'").run();
  const res = await create(form());
  assert.equal(res.status, 409);
});

test('stale pending claim frees its slot, a fresh one does not', async () => {
  await ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('old','${new Date(NOW - 600_000).toISOString()}','x','${SLOT}','x','pending','n','e','old@example.invalid')`).run();
  assert.equal((await create(form())).status, 200, 'a ten minute old pending row no longer holds the slot');
  await ctx.db.prepare('DELETE FROM bookings').run(); world.events.clear();
  await ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('new','${new Date(NOW - 30_000).toISOString()}','x','${SLOT}','x','pending','n','e','new@example.invalid')`).run();
  assert.equal((await create(form())).status, 409, 'a 30 second old pending row still holds it');
});

test('a time already busy on the real calendar is refused with 409 and nothing is stored', async () => {
  world.busy = [{ start: '2026-12-09T14:15:00Z', end: '2026-12-09T14:45:00Z' }];
  const res = await create(form());
  assert.equal(res.status, 409); assert.equal((await rows()).length, 0); assert.equal(world.events.size, 0);
});

test('Turnstile: failed token 400, service down 503, no secret 503; the booking is never made', async () => {
  world.turnstile = 'fail'; assert.equal((await create(form())).status, 400);
  world.turnstile = 'down'; assert.equal((await create(form())).status, 503);
  world.turnstile = 'pass'; const noSecret = await create(form(), env({ TURNSTILE_SECRET_KEY: undefined })); assert.equal(noSecret.status, 503);
  assert.equal((await create(form({ turnstileToken: '' }))).status, 400);
  assert.equal((await rows()).length, 0); assert.equal(world.events.size, 0);
});

test('request checks: origin, content type, size, JSON, honeypot, method', async () => {
  assert.equal((await onRequestPost({ request: post('/api/booking/create', form(), { Origin: 'https://evil.example.invalid' }), env: env() })).status, 403);
  assert.equal((await onRequestPost({ request: new Request(`${ORIGIN}/api/booking/create`, { method: 'POST', body: JSON.stringify(form()), headers: { 'Content-Type': 'application/json' } }), env: env() })).status, 403, 'no Origin header');
  assert.equal((await onRequestPost({ request: post('/api/booking/create', JSON.stringify(form()), { 'Content-Type': 'text/plain' }), env: env() })).status, 415);
  assert.equal((await create('{not json')).status, 400);
  assert.equal((await create('[1,2]')).status, 400);
  assert.equal((await create(form({ answers: { issue: 'x'.repeat(30_000) } }))).status, 413);
  assert.equal((await create(form({ website: 'http://spam.example.invalid' }))).status, 400);
  const get = await createAny({ request: new Request(`${ORIGIN}/api/booking/create`), env: env() });
  assert.equal(get.status, 405); assert.equal(get.headers.get('Allow'), 'POST');
  assert.equal(world.calls.length, 0, 'none of these reached Google or Turnstile');
});

test('field checks: email, name, acknowledgement, required and select answers, slot shape', async () => {
  const bad = async (over: Record<string, unknown>, field: string) => {
    const res = await create(form(over)); const out = await res.json() as any;
    assert.equal(res.status, 400, field); assert.ok(out.fields[field], `${field} flagged`);
  };
  await bad({ email: 'not-an-email' }, 'email');
  await bad({ email: 'a@b' }, 'email');
  await bad({ email: 'a b@example.invalid' }, 'email');
  await bad({ email: 'a..b@example.invalid' }, 'email');
  await bad({ email: 'a@example.invalid, b@example.invalid' }, 'email');
  await bad({ name: '   ' }, 'name');
  await bad({ ackPromo: false }, 'ackPromo');
  await bad({ ackPromo: undefined }, 'ackPromo');
  await bad({ answers: { issue: '' } }, 'q_issue');
  await bad({ answers: { issue: '   ' } }, 'q_issue');
  await bad({ slot: 'tomorrow' }, 'slot');
  await bad({ slot: '2026-12-09T14:00:00Z' }, 'slot');
  assert.equal((await rows()).length, 0);
});

test('a slot the rules would not offer is refused with 409 (weekend, off grid, too soon, too far)', async () => {
  for (const slot of ['2026-12-12T15:00:00.000Z', '2026-12-09T14:15:00.000Z', '2026-12-07T18:00:00.000Z', '2027-01-20T15:00:00.000Z']) {
    assert.equal((await create(form({ slot }))).status, 409, slot);
  }
});

test('header injection in the name cannot add email headers', async () => {
  const res = await create(form({ name: 'Eve\r\nBcc: attacker@example.invalid' }));
  assert.equal(res.status, 200);
  const raw = world.sent.map((m) => m.subject + m.to).join('|');
  assert.ok(!/\r|\n/.test(raw)); assert.ok(!/^Bcc:/m.test(world.sent[0].text.split('\n')[0]));
  assert.equal((await rows())[0].name, 'Eve Bcc: attacker@example.invalid');
});

test('per-email daily cap: the fourth booking in a day is refused', async () => {
  for (const [n, slot] of HOURLY.slice(0, 3).entries()) assert.equal((await create(form({ slot }), env(), { 'CF-Connecting-IP': `203.0.113.${n + 20}` })).status, 200);
  const res = await create(form({ slot: HOURLY[3] }), env(), { 'CF-Connecting-IP': '203.0.113.99' });
  assert.equal(res.status, 429); assert.equal(((await res.json()) as any).error, 'daily_limit');
});

test('per-IP hourly cap', async () => {
  const statuses: number[] = [];
  for (const [n, slot] of HOURLY.entries()) statuses.push((await create(form({ slot, email: `ip${n}@example.invalid` }))).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
});

test('a failed confirmation email never undoes the booking, and the problem is recorded', async () => {
  world.failGmail = true;
  const res = await create(form()); const out = await res.json() as any;
  assert.equal(res.status, 200); assert.equal(out.emailed, false); assert.equal(out.status, 'confirmed');
  const [row] = await rows(); assert.equal(row.status, 'confirmed'); assert.equal(row.emailed, 0); assert.match(row.email_error, /visitor.*Gmail send error 500/);
});

test('with the switch off or mistyped, every verb answers 404 JSON and nothing runs', async () => {
  for (const value of [undefined, '', 'false', 'TRUE', '1', 'yes', ' true']) {
    const e = env({ PUBLIC_FEATURE_BOOKING: value });
    for (const res of [await create(form(), e), await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: e }), await createAny({ request: new Request(`${ORIGIN}/api/booking/create`), env: e })]) {
      assert.equal(res.status, 404, String(value)); assert.equal(((await res.json()) as any).error, 'not_found');
    }
  }
  assert.equal(world.calls.length, 0); assert.equal((await rows()).length, 0);
});

test('failures are JSON, never a bare 500: missing database, unreadable database, calendar not set up, token refused', async () => {
  const noDb = await create(form(), env({ BOOKING_DB: undefined })); assert.equal(noDb.status, 503); await noDb.json();
  const brokenDb = { prepare() { throw new Error('D1 is down'); } };
  const res = await create(form(), env({ BOOKING_DB: brokenDb as any }));
  assert.equal(res.status, 500); assert.equal(((await res.json()) as any).error, 'server_error');
  assert.equal(res.headers.get('Content-Type'), 'application/json; charset=utf-8');
  const noCal = await create(form(), env({ GOOGLE_CALENDAR_ID: undefined })); assert.equal(noCal.status, 503); assert.equal(((await noCal.json()) as any).error, 'calendar_unavailable');
  world.tokenFails = true;
  const slots = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  assert.equal(slots.status, 503); assert.deepEqual(await slots.json(), { ok: false, error: 'calendar_unavailable' });
  const slotsNoDb = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env({ BOOKING_DB: undefined }) }); assert.equal(slotsNoDb.status, 503);
});

test('every reply carries the security headers', async () => {
  for (const res of [await create(form()), await create('{bad'), await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() }), await createAny({ request: new Request(`${ORIGIN}/api/booking/create`), env: env() })]) {
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.match(res.headers.get('Content-Security-Policy') ?? '', /default-src 'none'/);
    assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
    assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer');
  }
});

test('slots: open times only, no busy time, no held time, grouped by Toronto day', async () => {
  world.busy = [{ start: '2026-12-09T14:00:00Z', end: '2026-12-09T15:00:00Z' }]; // 09:00 to 10:00 Wednesday
  await ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('held','${new Date(NOW).toISOString()}','x','2026-12-09T15:00:00.000Z','x','confirmed','n','e','h@example.invalid')`).run();
  const res = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  const out = await res.json() as any;
  assert.equal(res.status, 200); assert.equal(out.timeZone, 'America/Toronto'); assert.equal(out.slotMinutes, 30);
  const wed = out.days.find((d: any) => d.date === '2026-12-09');
  assert.ok(!wed.slots.includes('2026-12-09T14:00:00.000Z') && !wed.slots.includes('2026-12-09T14:30:00.000Z'), 'busy 9:00 and 9:30 are gone');
  assert.ok(!wed.slots.includes('2026-12-09T15:00:00.000Z'), 'the held 10:00 is gone');
  assert.ok(!wed.slots.includes('2026-12-09T15:30:00.000Z'), 'the 30 minute break after the held call');
  assert.ok(wed.slots.includes('2026-12-09T16:00:00.000Z'), '11:00 is open again');
  // Monday 10:00 plus 8 hours is after 5 p.m., so the list starts at 9:00 on Tuesday.
  assert.equal(out.days[0].date, '2026-12-08'); assert.equal(out.days[0].slots[0], '2026-12-08T14:00:00.000Z');
  assert.ok(out.days.every((d: any) => d.slots.length > 0));
  assert.equal(world.calls.filter((c) => c.includes('freeBusy')).length, 1);
  await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  assert.equal(world.calls.filter((c) => c.includes('freeBusy')).length, 1, 'a second list inside 20 seconds reuses the calendar answer');
});

test('the 30 minute break: a booked call closes the times either side, on the list and on create', async () => {
  assert.equal((await create(form({ slot: SLOT2 }))).status, 200); // Wednesday 09:30
  const wed = ((await (await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() })).json()) as any).days.find((d: any) => d.date === '2026-12-09');
  for (const t of [SLOT, SLOT2, SLOT3]) assert.ok(!wed.slots.includes(t), `${t} is closed`);
  assert.ok(wed.slots.includes(SLOT4), '10:30 is open: a full 30 minutes after the 9:30 call ends');
  world.busy = []; // even if the calendar has not caught up, the database keeps the break
  for (const slot of [SLOT, SLOT3]) {
    const res = await create(form({ slot, email: `n${slot.slice(11, 13)}@example.invalid` }));
    assert.equal(res.status, 409); assert.equal(((await res.json()) as any).error, 'slot_unavailable');
  }
  assert.equal((await create(form({ slot: SLOT4, email: 'later@example.invalid' }))).status, 200);
});

test('two visitors taking neighbouring times at once: exactly one wins', async () => {
  world.insertDelayMs = 30;
  const [a, b] = await Promise.all([create(form({ slot: SLOT, email: 'a@example.invalid' })), create(form({ slot: SLOT2, email: 'b@example.invalid' }))]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(world.events.size, 1);
});

test('slots: a calendar that comes back unreadable is a failure, not "everything is free"', async () => {
  world.failFreeBusy = true;
  const res = await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: env() });
  assert.equal(res.status, 503);
});

test('retention: old bookings are deleted and old coded IPs cleared', async () => {
  const ins = (id: string, start: string, created: string) => ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm, ip_hash) VALUES ('${id}','${created}','x','${start}','x','confirmed','n','e','${id}@e','hash')`).run();
  await ins('ancient', '2024-01-10T15:00:00.000Z', '2024-01-01T00:00:00.000Z');
  await ins('recent', '2026-12-30T15:00:00.000Z', '2026-10-01T00:00:00.000Z');
  await ins('fresh', '2026-12-30T16:00:00.000Z', new Date(NOW).toISOString());
  await cleanUp(ctx.db, NOW);
  const r = await rows();
  assert.deepEqual(r.map((x) => x.id).sort(), ['fresh', 'recent']);
  assert.equal(r.find((x) => x.id === 'recent').ip_hash, null); assert.equal(r.find((x) => x.id === 'fresh').ip_hash, 'hash');
});

test('database: the partial unique index blocks two active rows on one start but not failed ones', async () => {
  const ins = (id: string, status: string) => ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('${id}','x','x','2030-01-01T15:00:00.000Z','x','${status}','n','e','e')`).run();
  await ins('a', 'confirmed');
  await assert.rejects(ins('b', 'pending'), /UNIQUE/);
  await ins('c', 'failed'); await ins('d', 'cancelled');
  await ctx.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = 'a'").run();
  await ins('e', 'pending');
  const idx = (await ctx.db.prepare("PRAGMA index_list('bookings')").all()).results as any[];
  assert.ok(idx.some((i) => i.name === 'uq_bookings_active_host_slot' && i.unique === 1 && i.partial === 1));
  await assert.rejects(ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES ('z','x','x','y','x','nonsense','n','e','e')`).run(), /CHECK/);
});

// Landing-page labels (owner decision 2026-12-07): /book-a-call/?from=<label>, listed in src/data/bookingSources.ts.
test('a listed landing label: the issue question is not required, and the owner sees where they came from', async () => {
  const res = await create(form({ from: 'post-quantum', answers: {} }));
  assert.equal(res.status, 200);
  const [row] = await rows();
  assert.deepEqual(JSON.parse(row.answers_json), { issue: '', from_page: 'post-quantum' });
  const [toVisitor, toOwner] = world.sent;
  assert.match(toOwner.text, /Came from: Post-quantum encryption landing page \(\?from=post-quantum\)/);
  assert.match(toOwner.text, /\(not asked: came from a landing page\)/);
  assert.ok(!/landing|from=/.test(toVisitor.text), 'the visitor email does not mention where they came from');
  const ev = [...world.events.values()][0].body;
  assert.match(ev.description, /Topic: Getting ready for post-quantum encryption/);
  assert.ok(!/landing|from=/.test(ev.description), 'the event the visitor sees does not mention where they came from');
});

test('an unlisted or hostile from value is ignored: the question stays required and nothing of it is kept', async () => {
  for (const from of ['not-a-landing-page', 'Post-Quantum', 'x@example.invalid', 'post-quantum\r\nBcc: x@example.invalid', 'constructor', '__proto__', ['post-quantum'], 42]) {
    const res = await create(form({ from, answers: {} }));
    assert.equal(res.status, 400, String(from)); assert.equal(((await res.json()) as any).fields.q_issue, 'This question needs an answer.');
  }
  const hostile = 'hostile-sender@evil.invalid\r\nBcc: evil@evil.invalid';
  assert.equal((await create(form({ from: hostile }))).status, 200);
  const [row] = await rows();
  const everything = JSON.stringify(row) + world.sent.map((m) => m.subject + m.text).join('') + JSON.stringify([...world.events.values()]);
  assert.ok(!everything.includes('evil.invalid') && !everything.includes('from_page'), 'the hostile value is nowhere, and no label was stored');
  assert.match(world.sent[1].text, /Came from: the booking page directly/);
});

test('real-world email addresses are accepted, including a plus tag (owner check, 2026-12-07)', async () => {
  const ok = ['first.last+tag@example.invalid', 'a+b+c@sub.example.invalid', "o'brien@example.invalid", 'UPPER.Case@Example.Invalid', 'x_y-z@example.co.invalid'];
  for (const [n, email] of ok.entries()) {
    const res = await create(form({ email, slot: HOURLY[n] }), env(), { 'CF-Connecting-IP': `203.0.113.${n + 60}` });
    assert.equal(res.status, 200, email);
  }
  const [row] = await rows();
  assert.equal(row.email_norm, 'first.last+tag@example.invalid', 'the plus tag is kept, not stripped');
});

test('a campaign tag skips the question; the tags are stored and shown to the owner, never to the visitor', async () => {
  const utm = { utm_source: 'newsletter', utm_campaign: 'it-pqc', utm_content: 'version-b' };
  const res = await create(form({ utm, answers: {} }));
  assert.equal(res.status, 200);
  const [row] = await rows();
  assert.deepEqual(JSON.parse(row.answers_json), { issue: '', ...utm });
  const [toVisitor, toOwner] = world.sent;
  assert.match(toOwner.text, /Campaign tags: utm_source=newsletter; utm_campaign=it-pqc; utm_content=version-b/);
  assert.match(toOwner.text, /Came from: a campaign link/);
  assert.match(toOwner.text, /\(not asked: came from a campaign link\)/);
  const ev = [...world.events.values()][0].body;
  assert.match(ev.description, /Topic: A first conversation about your technology/);
  for (const seen of [toVisitor.subject + toVisitor.text, ev.description + ev.summary]) assert.ok(!/utm_|version-b|newsletter/.test(seen), 'no tag value where the visitor can see it');
});

test('a listed label and tags together: the label gives the topic, both are stored', async () => {
  assert.equal((await create(form({ from: 'it-pqc', utm: { utm_content: 'version-a' }, answers: {} }))).status, 200);
  const [row] = await rows();
  assert.deepEqual(JSON.parse(row.answers_json), { issue: '', from_page: 'it-pqc', utm_content: 'version-a' });
  assert.match([...world.events.values()][0].body.description, /Topic: Post-quantum encryption: where to start/);
});

test('tags that fail the rule do not count: the question stays required and nothing of them is kept', async () => {
  for (const utm of [{ utm_source: 'x@evil.invalid' }, { utm_content: 'evil.invalid\r\nBcc: a' }, { gclid: 'evil.invalid' }, 'utm_source=evil.invalid', ['evil.invalid'], {}]) {
    const res = await create(form({ utm, answers: {} }));
    assert.equal(res.status, 400, JSON.stringify(utm));
  }
  assert.equal((await create(form({ utm: { utm_source: 'x@evil.invalid', gclid: 'evil.invalid' } }))).status, 200);
  const [row] = await rows();
  const everything = JSON.stringify(row) + world.sent.map((m) => m.subject + m.text).join('') + JSON.stringify([...world.events.values()]);
  assert.ok(!everything.includes('evil.invalid') && !everything.includes('utm_'), 'the rejected value is nowhere');
  assert.ok(!world.sent[1].text.includes('Campaign tags'), 'no tag line without tags');
});
