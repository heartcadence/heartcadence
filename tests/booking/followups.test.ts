// Follow-ups to B5: retention backstop, per-email limit, host settings and the host column.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../../functions/api/booking/create.ts';
import { onRequestGet as slotsGet } from '../../functions/api/booking/slots.ts';
import { cleanUp, maybeCleanUp, resetTidyThrottle } from '../../functions/_lib/booking/db.ts';
import { getHost, HostConfigError, MAX_CALENDARS } from '../../functions/_lib/booking/hosts.ts';
import { baseEnv, fakeWorld, makeDb, ORIGIN, post, RETENTION_SQL, SCHEMA, type FakeWorld } from './helpers.ts';

const NOW = Date.parse('2026-12-07T15:00:00Z'); // Monday 10:00 in Toronto
const SLOT = '2026-12-09T14:00:00.000Z';

let ctx: Awaited<ReturnType<typeof makeDb>>;
let world: FakeWorld;
before(async () => { ctx = await makeDb(); });
after(async () => { await ctx.dispose(); });
beforeEach(async () => {
  await ctx.db.prepare('DELETE FROM bookings').run();
  world?.restore();
  world = fakeWorld(NOW);
  resetTidyThrottle();
});

const form = (over: Record<string, unknown> = {}) => ({
  name: 'Test Person', email: 'limit.person@example.invalid', company: '', slot: SLOT, ackPromo: true, turnstileToken: 'dummy-token',
  answers: { business: 'We run a small clinic.', topic: 'Not sure yet', goal: '' }, ...over,
});
const env = (extra = {}) => baseEnv(ctx.db, extra);
const create = (body: unknown, e = env()) => onRequestPost({ request: post('/api/booking/create', body), env: e });
const slots = (e = env()) => slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: e });
const rows = async () => (await ctx.db.prepare('SELECT * FROM bookings ORDER BY created_at').all()).results as any[];

// A row of any status for one email, created "now" (frozen), on a far-away day so the slot index never clashes.
const seed = (n: number, status: string, createdAt = new Date(NOW - 3_600_000).toISOString(), email = 'limit.person@example.invalid') =>
  ctx.db.prepare(
    `INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm) VALUES (?, ?, ?, ?, ?, ?, 'n', ?, ?)`,
  ).bind(`seed${n}${status}`, createdAt, createdAt, `2030-01-0${n}T15:00:00.000Z`, `2030-01-0${n}T15:30:00.000Z`, status, email, email).run();

// --- item 3: per-email limit -------------------------------------------------------------------------------------

test('three earlier failed or cancelled attempts do not block a real booking', async () => {
  await seed(1, 'failed'); await seed(2, 'failed'); await seed(3, 'cancelled');
  const res = await create(form());
  assert.equal(res.status, 200);
});

test('three confirmed bookings in a day do block a fourth, and a stale pending row does not count', async () => {
  await seed(1, 'confirmed'); await seed(2, 'confirmed'); await seed(3, 'confirmed');
  const blocked = await create(form());
  assert.equal(blocked.status, 429); assert.equal(((await blocked.json()) as any).error, 'daily_limit');

  await ctx.db.prepare("DELETE FROM bookings WHERE id LIKE 'seed3%'").run();
  await seed(3, 'pending', new Date(NOW - 10 * 60_000).toISOString()); // older than the 3 minute stale cutoff
  assert.equal((await create(form())).status, 200);
});

test('a fresh pending row still counts toward the per-email limit', async () => {
  await seed(1, 'confirmed'); await seed(2, 'confirmed'); await seed(3, 'pending', new Date(NOW - 60_000).toISOString());
  assert.equal((await create(form())).status, 429);
});

// --- item 1: retention backstop ----------------------------------------------------------------------------------

async function seedRetention() {
  await ctx.db.prepare('DELETE FROM bookings').run();
  const old = new Date(NOW); old.setUTCMonth(old.getUTCMonth() - 30);
  const recent = new Date(NOW); recent.setUTCMonth(recent.getUTCMonth() - 6);
  const day = (ms: number) => new Date(NOW - ms * 86_400_000).toISOString();
  const add = (id: string, start: string, created: string, ip: string | null) =>
    ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm, ip_hash) VALUES (?, ?, ?, ?, ?, 'confirmed', 'n', 'e', 'e', ?)`).bind(id, created, created, start, start, ip).run();
  await add('old-call', old.toISOString(), old.toISOString(), 'ip1');
  await add('recent-oldip', new Date(recent.getTime() + 3_600_000).toISOString(), day(60), 'ip2');
  await add('recent-newip', recent.toISOString(), day(5), 'ip3');
  await add('future', new Date(NOW + 5 * 86_400_000).toISOString(), day(1), 'ip4');
}
const snapshot = async () => (await ctx.db.prepare('SELECT id, ip_hash FROM bookings ORDER BY id').all()).results;

test('retention.sql and cleanUp() give the same result', async () => {
  await seedRetention();
  await cleanUp(ctx.db, NOW);
  const viaCode = await snapshot();
  await seedRetention();
  // The SQL file uses SQLite's own clock, so run it with the clock the data was built for.
  const sql = RETENTION_SQL.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(';').map((s) => s.trim()).filter(Boolean)
    .map((s) => s.replace(/'now'/g, `'${new Date(NOW).toISOString().replace('T', ' ').slice(0, 19)}'`));
  for (const s of sql) await ctx.db.prepare(s).run();
  assert.deepEqual(await snapshot(), viaCode);
  assert.deepEqual(viaCode.map((r: any) => [r.id, r.ip_hash]), [['future', 'ip4'], ['recent-newip', 'ip3'], ['recent-oldip', null]]);
});

test('reading slots tidies up at most once every six hours', async () => {
  await seedRetention();
  const waits: Promise<unknown>[] = [];
  const e = env();
  await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: e, waitUntil: (p) => { waits.push(p); } });
  await Promise.all(waits);
  assert.equal((await rows()).some((r) => r.id === 'old-call'), false, 'old row removed on a slot read');
  await seedRetention();
  await slotsGet({ request: new Request(`${ORIGIN}/api/booking/slots`), env: e, waitUntil: (p) => { waits.push(p); } });
  await Promise.all(waits);
  assert.equal((await rows()).some((r) => r.id === 'old-call'), true, 'second read inside six hours does not tidy again');
});

test('maybeCleanUp swallows database errors', async () => {
  const broken = { prepare() { throw new Error('D1 is down'); } };
  const waits: Promise<unknown>[] = [];
  assert.doesNotThrow(() => maybeCleanUp(broken as any, NOW, (p) => { waits.push(p); }));
  await Promise.all(waits);
});

// --- item 4 (middle path): host settings and the host column ------------------------------------------------------

test('no host settings: one host built from today\'s settings', () => {
  const h = getHost(env());
  assert.deepEqual(h, { id: 'default', calendarId: 'calendar@example.invalid', notifyTo: 'notify@example.invalid', busyCalendarIds: [] });
  assert.equal(getHost(env({ BOOKING_NOTIFY_TO: 'booking@example.invalid' })).notifyTo, 'booking@example.invalid');
  assert.throws(() => getHost(env({ GOOGLE_CALENDAR_ID: undefined })), (e: any) => e instanceof HostConfigError && e.code === 'calendar_unavailable');
});

test('BOOKING_HOSTS: one host with extra calendars is read; anything odd fails closed', () => {
  const ok = getHost(env({ BOOKING_HOSTS: JSON.stringify([{ id: 'host-a', calendarId: 'a@example.invalid', notifyTo: 'a-notify@example.invalid', busyCalendarIds: ['b@example.invalid', 'b@example.invalid', 'a@example.invalid'] }]) }));
  assert.deepEqual(ok, { id: 'host-a', calendarId: 'a@example.invalid', notifyTo: 'a-notify@example.invalid', busyCalendarIds: ['b@example.invalid'] });
  const bad = (v: string) => assert.throws(() => getHost(env({ BOOKING_HOSTS: v })), HostConfigError);
  bad('not json'); bad('[]'); bad('{}');
  bad(JSON.stringify([{ id: 'host-a', calendarId: 'a@x.invalid' }, { id: 'host-b', calendarId: 'b@x.invalid' }]));
  bad(JSON.stringify([{ id: 'Host A', calendarId: 'a@x.invalid' }]));
  bad(JSON.stringify([{ id: 'host-a' }]));
  bad(JSON.stringify([{ id: 'host-a', calendarId: 'a@x.invalid', busyCalendarIds: 'b@x.invalid' }]));
  bad(JSON.stringify([{ id: 'host-a', calendarId: 'a@x.invalid', busyCalendarIds: Array.from({ length: MAX_CALENDARS }, (_, i) => `c${i}@x.invalid`) }]));
});

test('default host: row records host "default", event goes to GOOGLE_CALENDAR_ID, notice goes to the notify address', async () => {
  const res = await create(form());
  assert.equal(res.status, 200);
  const [row] = await rows();
  assert.equal(row.host_id, 'default');
  assert.ok(world.calls.some((c) => c.includes('/calendars/calendar%40example.invalid/events')));
  assert.equal(world.sent[1].to, 'notify@example.invalid');
});

test('named host: the event is on that host\'s calendar, the notice goes to that host, the row records the host', async () => {
  const e = env({ BOOKING_HOSTS: JSON.stringify([{ id: 'host-a', calendarId: 'a@example.invalid', notifyTo: 'a-notify@example.invalid' }]) });
  const res = await create(form(), e);
  assert.equal(res.status, 200);
  const [row] = await rows();
  assert.equal(row.host_id, 'host-a');
  assert.ok(world.calls.some((c) => c.includes('/calendars/a%40example.invalid/events')));
  assert.ok(!world.calls.some((c) => c.includes('calendar%40example.invalid')));
  assert.equal(world.sent[1].to, 'a-notify@example.invalid');
});

test('extra busy calendars ride the same free/busy call and block the slot', async () => {
  const e = env({ BOOKING_HOSTS: JSON.stringify([{ id: 'host-a', calendarId: 'a@example.invalid', busyCalendarIds: ['b@example.invalid'] }]) });
  world.busyByCalendar['b@example.invalid'] = [{ start: SLOT, end: '2026-12-09T14:30:00.000Z' }];
  const res = await slots(e);
  assert.equal(res.status, 200);
  assert.deepEqual(world.freeBusyIds, ['a@example.invalid', 'b@example.invalid']);
  assert.equal(world.calls.filter((c) => c.endsWith('/freeBusy')).length, 1);
  const days = ((await res.json()) as any).days as any[];
  assert.equal(JSON.stringify(days).includes(SLOT), false, 'the slot on the extra calendar is not offered');
  const book = await create(form(), e);
  assert.equal(book.status, 409);
});

test('an unreadable extra calendar fails closed: slots and create answer 503', async () => {
  const e = env({ BOOKING_HOSTS: JSON.stringify([{ id: 'host-a', calendarId: 'a@example.invalid', busyCalendarIds: ['b@example.invalid'] }]) });
  world.unreadable = ['b@example.invalid'];
  assert.equal((await slots(e)).status, 503);
  assert.equal((await create(form(), e)).status, 503);
  assert.equal((await rows()).length, 0);
});

test('bad BOOKING_HOSTS: both routes answer 503 not_set_up and touch nothing', async () => {
  const e = env({ BOOKING_HOSTS: '[{"id":"host-a","calendarId":"a@x.invalid"},{"id":"host-b","calendarId":"b@x.invalid"}]' });
  const s = await slots(e); assert.equal(s.status, 503); assert.equal(((await s.json()) as any).error, 'not_set_up');
  const c = await create(form(), e); assert.equal(c.status, 503); assert.equal(((await c.json()) as any).error, 'not_set_up');
  assert.deepEqual(world.calls, []);
});

test('migration 0002: existing rows get host "default", and the new index is per host and still stops a double booking', async () => {
  const ins = (id: string, host: string) => ctx.db.prepare(`INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm, host_id) VALUES ('${id}','x','x','2030-01-01T15:00:00.000Z','x','confirmed','n','e','e','${host}')`).run();
  await ins('a', 'default');
  await assert.rejects(ins('b', 'default'), /UNIQUE/);
  await ins('c', 'host-b'); // the data model is ready for a second host
  const idx = (await ctx.db.prepare("PRAGMA index_list('bookings')").all()).results as any[];
  assert.ok(!idx.some((i) => i.name === 'uq_bookings_active_slot'), 'the old one-column index is gone');
});

test('trap: running 0001 again after 0002 brings the old one-column index back', async () => {
  const names = async () => ((await ctx.db.prepare("PRAGMA index_list('bookings')").all()).results as any[]).map((i) => i.name);
  assert.ok(!(await names()).includes('uq_bookings_active_slot'));
  const stmts = SCHEMA.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(';').map((s) => s.trim()).filter(Boolean);
  for (const s of stmts.filter((x) => /^CREATE (UNIQUE )?INDEX/.test(x) && x.includes('uq_bookings_active_slot'))) await ctx.db.prepare(s).run();
  assert.ok((await names()).includes('uq_bookings_active_slot'), 'documented: do not re-run 0001 after 0002');
  await ctx.db.prepare('DROP INDEX uq_bookings_active_slot').run(); // leave the schema as shipped for the other tests
});

test('a confirmed replay still answers when the host settings are gone', async () => {
  assert.equal((await create(form())).status, 200);
  const res = await create(form(), env({ GOOGLE_CALENDAR_ID: undefined }));
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as any).replay, true);
});
