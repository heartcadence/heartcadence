// Google Calendar calls for booking: free/busy and creating the event.
// Uses the shared Google project. The same refresh token (re-minted with the calendar.events and calendar.freebusy
// scopes as well as gmail.send) serves Gmail and Calendar. Until it is re-minted, Google refuses calendar calls and
// the slots reply is a JSON 503 with the email fallback.
//
// freeBusy is used, not events.list: it returns bare busy intervals and never the titles, guests or notes of other events.
import { GOOGLE_CALENDAR_API, GOOGLE_TOKEN_URL } from './config.ts';
import type { Host } from './hosts.ts';
import type { Env } from './http.ts';

export class GoogleError extends Error {
  readonly status: number;
  readonly reason: string;
  constructor(status: number, reason: string) {
    super(`Google error ${status} ${reason}`);
    this.name = 'GoogleError';
    this.status = status;
    this.reason = reason;
  }
}

// Access tokens last an hour. Kept inside the running instance so a busy page does not mint one per request.
const tokenCache = new Map<string, { token: string; expiresAt: number }>();

export function clearGoogleCaches(): void {
  tokenCache.clear();
  busyCache.clear();
}

export async function googleToken(env: Env): Promise<string> {
  if (!env.GMAIL_CLIENT_ID || !env.GMAIL_CLIENT_SECRET || !env.GMAIL_REFRESH_TOKEN) throw new GoogleError(503, 'google_not_configured');
  const key = `${env.GMAIL_CLIENT_ID}:${env.GMAIL_REFRESH_TOKEN.slice(-12)}`;
  const hit = tokenCache.get(key);
  if (hit && Date.now() < hit.expiresAt - 60_000) return hit.token;

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID,
      client_secret: env.GMAIL_CLIENT_SECRET,
      refresh_token: env.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    // invalid_grant usually means the token was revoked, or the info@ password changed and it must be re-minted.
    throw new GoogleError(res.status || 502, `token_${body.error ?? 'failed'}`);
  }
  tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 });
  return body.access_token;
}

async function call<T>(env: Env, path: string, init: RequestInit & { query?: Record<string, string> } = {}): Promise<T> {
  const token = await googleToken(env);
  const url = new URL(`${GOOGLE_CALENDAR_API}${path}`);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  const { query: _query, ...rest } = init;
  const res = await fetch(url, { ...rest, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
  const body = (await res.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[]; message?: string } };
  if (!res.ok) throw new GoogleError(res.status, body.error?.errors?.[0]?.reason ?? 'calendar_error');
  return body as T;
}

export interface BusyBlock { start: number; end: number }

// Short reuse of the slot list's calendar answer, inside one running instance. Create never uses it.
const busyCache = new Map<string, { at: number; busy: BusyBlock[] }>();

// Busy time of one host: their own calendar plus any extra calendars listed for them, all in one free/busy call.
export async function getBusy(env: Env, host: Host, fromMs: number, toMs: number, cacheSeconds = 0): Promise<BusyBlock[]> {
  const ids = [host.calendarId, ...host.busyCalendarIds];
  // Round the window to the minute so near-identical requests share an answer.
  const from = Math.floor(fromMs / 60_000) * 60_000;
  const to = Math.ceil(toMs / 60_000) * 60_000;
  const key = `${ids.join(',')}|${from}|${to}`;
  const hit = busyCache.get(key);
  if (cacheSeconds > 0 && hit && Date.now() - hit.at < cacheSeconds * 1000) return hit.busy;

  const body = await call<{ calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }> }>(env, '/freeBusy', {
    method: 'POST',
    body: JSON.stringify({ timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), items: ids.map((id) => ({ id })) }),
  });
  // A calendar that cannot be read comes back with errors and no busy list. Treat any such calendar as a failure, not as "free".
  const busy: BusyBlock[] = [];
  for (const id of ids) {
    const entry = body.calendars?.[id];
    if (!entry || (entry.errors && entry.errors.length > 0)) throw new GoogleError(502, 'calendar_unreadable');
    for (const b of entry.busy ?? []) busy.push({ start: new Date(b.start).getTime(), end: new Date(b.end).getTime() });
  }
  if (busyCache.size > 20) busyCache.clear();
  busyCache.set(key, { at: Date.now(), busy });
  return busy;
}

// Does the event for this booking id exist (and not cancelled)? null when it does not, or when Google cannot say.
// Used on a retry: an earlier attempt may have made the event and then lost its answer.
export async function findEvent(env: Env, host: Host, id: string): Promise<{ meetUrl: string | null } | null> {
  const calendarId = host.calendarId;
  try {
    const ev = await call<{ status?: string; hangoutLink?: string }>(env, `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(id)}`);
    return ev.status === 'cancelled' ? null : { meetUrl: ev.hangoutLink ?? null };
  } catch {
    return null;
  }
}

export type EventState = { gone: true } | { gone: false; startIso: string; endIso: string };

// Where is this booking's event now? "gone" means deleted on the calendar: Google keeps a deleted event and answers for it
// with status "cancelled" (or 410). Anything else that is not a clear answer throws, a 404 included, because that can also
// mean the event is on another calendar or the calendar setting changed. Only the booking's own event is read, by its id.
export async function getEventState(env: Env, host: Host, id: string): Promise<EventState> {
  let ev: { status?: string; start?: { dateTime?: string }; end?: { dateTime?: string } };
  try {
    ev = await call(env, `/calendars/${encodeURIComponent(host.calendarId)}/events/${encodeURIComponent(id)}`, { query: { fields: 'status,start,end' }, signal: AbortSignal.timeout(5000) });
  } catch (e) {
    if (e instanceof GoogleError && e.status === 410) return { gone: true };
    throw e;
  }
  if (ev.status === 'cancelled') return { gone: true };
  const start = Date.parse(ev.start?.dateTime ?? '');
  const end = Date.parse(ev.end?.dateTime ?? '');
  // An event turned into an all-day one has no clock time to copy.
  if (!(end > start)) throw new GoogleError(502, 'event_without_time');
  // The same text form the database stores, so times compare correctly there.
  return { gone: false, startIso: new Date(start).toISOString(), endIso: new Date(end).toISOString() };
}

export interface NewEvent {
  id: string;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  timeZone: string;
  attendeeEmail: string;
  attendeeName: string;
  addMeet: boolean;
}

export interface CreatedEvent { id: string; meetUrl: string | null; alreadyExisted: boolean }

export async function createEvent(env: Env, host: Host, ev: NewEvent): Promise<CreatedEvent> {
  const calendarId = host.calendarId;
  const path = `/calendars/${encodeURIComponent(calendarId)}/events`;
  try {
    const created = await call<{ id: string; hangoutLink?: string }>(env, path, {
      method: 'POST',
      // sendUpdates=all makes Google email the invitee its own calendar invitation.
      query: { sendUpdates: 'all', ...(ev.addMeet ? { conferenceDataVersion: '1' } : {}) },
      body: JSON.stringify({
        id: ev.id,
        summary: ev.summary,
        description: ev.description,
        start: { dateTime: ev.startIso, timeZone: ev.timeZone },
        end: { dateTime: ev.endIso, timeZone: ev.timeZone },
        attendees: [{ email: ev.attendeeEmail, displayName: ev.attendeeName }],
        guestsCanModify: false,
        guestsCanInviteOthers: false,
        guestsCanSeeOtherGuests: false,
        reminders: { useDefault: true },
        ...(ev.addMeet ? { conferenceData: { createRequest: { requestId: ev.id, conferenceSolutionKey: { type: 'hangoutsMeet' } } } } : {}),
      }),
    });
    return { id: created.id, meetUrl: created.hangoutLink ?? null, alreadyExisted: false };
  } catch (e) {
    if (!(e instanceof GoogleError) || e.status !== 409) throw e;
    // The id exists: an earlier attempt of this same booking got through. That is the outcome we want, unless the
    // event was deleted on the calendar since (a deleted event keeps its id), in which case the slot is not ours.
    const existing = await call<{ id: string; status?: string; hangoutLink?: string }>(env, `${path}/${encodeURIComponent(ev.id)}`);
    if (existing.status === 'cancelled') throw new GoogleError(409, 'event_cancelled');
    return { id: existing.id, meetUrl: existing.hangoutLink ?? null, alreadyExisted: true };
  }
}
