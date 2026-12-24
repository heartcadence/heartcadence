// Shared helpers for the booking tests. Run with: npm run test:booking
// Real local D1 (in memory, through wrangler's getPlatformProxy). Outbound calls (Google, Gmail, Turnstile) are replaced
// by a fake fetch, so no network is used and nothing real can be touched. Dummy secrets only.
import { readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { clearGoogleCaches } from '../../functions/_lib/booking/google.ts';
import type { Env } from '../../functions/_lib/booking/http.ts';

const read = (f: string) => readFileSync(new URL(`../../migrations/booking/${f}`, import.meta.url), 'utf8');
// The real migration, so the tests run on exactly the schema that ships.
export const SCHEMA = read('0001_init.sql');
export const RETENTION_SQL = read('retention.sql');

export async function makeDb() {
  const proxy = await getPlatformProxy<{ BOOKING_DB: any }>({ configPath: new URL('./wrangler.jsonc', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), persist: false });
  const db = proxy.env.BOOKING_DB;
  const statements = SCHEMA.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(';').map((s) => s.trim()).filter(Boolean);
  for (const s of statements) await db.prepare(s).run();
  return { db, dispose: () => proxy.dispose() };
}

export const baseEnv = (db: unknown, extra: Partial<Env> = {}): Env => ({
  BOOKING_DB: db as Env['BOOKING_DB'],
  PUBLIC_FEATURE_BOOKING: 'true',
  GOOGLE_CALENDAR_ID: 'calendar@example.invalid',
  GMAIL_CLIENT_ID: 'dummy-client-id',
  GMAIL_CLIENT_SECRET: 'dummy-client-secret',
  GMAIL_REFRESH_TOKEN: 'dummy-refresh-token-0123456789',
  GMAIL_SENDER: 'sender@example.invalid',
  NOTIFY_TO: 'notify@example.invalid',
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
  BOOKING_IP_SECRET: 'dummy-ip-secret-for-tests-only',
  ...extra,
});

export interface FakeWorld {
  busy: { start: string; end: string }[];
  events: Map<string, { status: string; body: any }>;
  sent: { to: string; subject: string; text: string }[];
  calls: string[];
  turnstile: 'pass' | 'fail' | 'down';
  failCalendarInsert: boolean;
  /** The insert stores the event and then answers 500, like a timeout after Google committed it. */
  failAfterCreate: boolean;
  failGmail: boolean;
  failFreeBusy: boolean;
  /** Extra busy blocks on one named calendar, and calendars Google refuses to read. */
  busyByCalendar: Record<string, { start: string; end: string }[]>;
  unreadable: string[];
  /** The calendar ids of the latest free/busy request. */
  freeBusyIds: string[];
  tokenFails: boolean;
  /** Reading one event answers with this error status, or the network fails. */
  eventGetStatus?: number;
  eventGetThrows?: boolean;
  insertDelayMs: number;
  /** Swapped in by a test to see what the visitor was sent. */
  restore: () => void;
}

// A fake Google, Gmail and Turnstile. Date.now can be frozen with `now`.
export function fakeWorld(now?: number): FakeWorld {
  clearGoogleCaches();
  const realFetch = globalThis.fetch;
  const realNow = Date.now;
  if (now !== undefined) Date.now = () => now;
  const w: FakeWorld = {
    busy: [], events: new Map(), sent: [], calls: [], turnstile: 'pass', failCalendarInsert: false, failAfterCreate: false, failGmail: false, failFreeBusy: false, busyByCalendar: {}, unreadable: [], freeBusyIds: [], tokenFails: false, insertDelayMs: 0,
    restore: () => { globalThis.fetch = realFetch; Date.now = realNow; },
  };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const method = String(init?.method ?? 'GET').toUpperCase();
    w.calls.push(`${method} ${url.origin}${url.pathname}`);
    if (url.host === 'oauth2.googleapis.com') {
      return w.tokenFails ? reply(400, { error: 'invalid_grant' }) : reply(200, { access_token: 'dummy-access-token', expires_in: 3600 });
    }
    if (url.host === 'challenges.cloudflare.com') {
      if (w.turnstile === 'down') return reply(500, {});
      return reply(200, w.turnstile === 'pass' ? { success: true } : { success: false, 'error-codes': ['invalid-input-response'] });
    }
    if (url.pathname.endsWith('/freeBusy')) {
      if (w.failFreeBusy) return reply(500, { error: { errors: [{ reason: 'backendError' }] } });
      const ids: string[] = JSON.parse(init.body).items.map((i: any) => i.id);
      w.freeBusyIds = ids;
      // Like the real calendar: every event that is not cancelled is busy time.
      const fromEvents = [...w.events.values()].filter((e) => e.status !== 'cancelled').map((e) => ({ start: e.body.start.dateTime, end: e.body.end.dateTime }));
      const calendars: Record<string, unknown> = {};
      for (const id of ids) calendars[id] = w.unreadable.includes(id) ? { errors: [{ reason: 'notFound' }] } : { busy: [...w.busy, ...(w.busyByCalendar[id] ?? []), ...fromEvents] };
      return reply(200, { calendars });
    }
    if (url.host === 'www.googleapis.com' && url.pathname.includes('/events')) {
      const parts = url.pathname.split('/events');
      const eventId = decodeURIComponent((parts[1] ?? '').replace(/^\//, ''));
      if (method === 'POST') {
        if (w.insertDelayMs) await new Promise((r) => setTimeout(r, w.insertDelayMs));
        if (w.failCalendarInsert) return reply(500, { error: { errors: [{ reason: 'backendError' }] } });
        const body = JSON.parse(init.body);
        if (w.events.has(body.id)) return reply(409, { error: { errors: [{ reason: 'duplicate' }] } });
        w.events.set(body.id, { status: 'confirmed', body });
        if (w.failAfterCreate) return reply(500, { error: { errors: [{ reason: 'backendError' }] } });
        return reply(200, { id: body.id, hangoutLink: `https://meet.example.invalid/${body.id.slice(0, 6)}` });
      }
      if (method === 'GET') {
        if (w.eventGetThrows) throw new TypeError('fetch failed');
        if (w.eventGetStatus) return reply(w.eventGetStatus, { error: { errors: [{ reason: 'backendError' }] } });
        const ev = w.events.get(eventId);
        return ev ? reply(200, { id: eventId, status: ev.status, start: ev.body.start, end: ev.body.end, hangoutLink: `https://meet.example.invalid/${eventId.slice(0, 6)}` }) : reply(404, { error: { errors: [{ reason: 'notFound' }] } });
      }
    }
    if (url.host === 'gmail.googleapis.com') {
      if (w.failGmail) return reply(500, {});
      const raw = String(init.body);
      const header = (n: string) => new RegExp(`^${n}: (.*)$`, 'm').exec(raw)?.[1] ?? '';
      const b64 = raw.split('\r\n\r\n')[1].replace(/\r\n/g, '');
      const text = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
      w.sent.push({ to: header('To'), subject: header('Subject'), text });
      return reply(200, { id: 'sent' });
    }
    return reply(404, { error: 'unexpected call to ' + url.href });
  }) as typeof fetch;
  return w;
}

export const ORIGIN = 'https://site.example.invalid';

export function post(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': '203.0.113.7', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
