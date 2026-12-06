// Who takes a booking: the "host". Today there is exactly one. The shape is ready for more (see docs/integrations/booking.md),
// but the code deliberately refuses more than one until the pick rule is built, so nothing half-works.
//
// No settings at all = one host named "default", built from the settings that already exist. That is today's behaviour.
// BOOKING_HOSTS (optional, a JSON list in a Pages variable, never in the repo) names the host and may add extra calendars
// of the same person that also block times:
//   [{"id":"host-a","calendarId":"...","notifyTo":"...","busyCalendarIds":["..."]}]
import type { Env } from './http.ts';

export interface Host {
  id: string;
  /** Where the event is created and where free/busy is read. */
  calendarId: string;
  /** Where the owner notice goes. */
  notifyTo: string;
  /** Extra calendars that also block this host's times (read for free/busy only). */
  busyCalendarIds: string[];
}

// Google's free/busy call takes at most 50 calendars in one request.
export const MAX_CALENDARS = 50;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;

export class HostConfigError extends Error {
  /** The error word the visitor-facing JSON carries. A missing calendar keeps today's word. */
  readonly code: 'calendar_unavailable' | 'not_set_up';
  constructor(reason: string, code: 'calendar_unavailable' | 'not_set_up' = 'not_set_up') {
    super(`booking hosts: ${reason}`);
    this.name = 'HostConfigError';
    this.code = code;
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function getHost(env: Env): Host {
  const raw = str(env.BOOKING_HOSTS);
  if (!raw) {
    const calendarId = str(env.GOOGLE_CALENDAR_ID);
    if (!calendarId) throw new HostConfigError('calendar_not_configured', 'calendar_unavailable');
    return { id: 'default', calendarId, notifyTo: str(env.BOOKING_NOTIFY_TO) || str(env.NOTIFY_TO) || str(env.GMAIL_SENDER), busyCalendarIds: [] };
  }
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    throw new HostConfigError('BOOKING_HOSTS is not valid JSON');
  }
  if (!Array.isArray(list) || list.length === 0) throw new HostConfigError('BOOKING_HOSTS must be a list with one host');
  if (list.length > 1) throw new HostConfigError('more than one host is not supported yet');
  const h = list[0] as Record<string, unknown>;
  if (!h || typeof h !== 'object') throw new HostConfigError('host entry is not an object');
  const id = str(h.id);
  const calendarId = str(h.calendarId);
  if (!ID_PATTERN.test(id)) throw new HostConfigError('host id must be lower-case letters, digits or hyphens');
  if (!calendarId) throw new HostConfigError('host calendarId is missing');
  const extra = h.busyCalendarIds === undefined ? [] : h.busyCalendarIds;
  if (!Array.isArray(extra) || extra.some((c) => !str(c))) throw new HostConfigError('busyCalendarIds must be a list of calendar ids');
  const busyCalendarIds = [...new Set((extra as string[]).map(str))].filter((c) => c !== calendarId);
  if (busyCalendarIds.length + 1 > MAX_CALENDARS) throw new HostConfigError(`more than ${MAX_CALENDARS} calendars`);
  const notifyTo = str(h.notifyTo) || str(env.BOOKING_NOTIFY_TO) || str(env.NOTIFY_TO) || str(env.GMAIL_SENDER);
  return { id, calendarId, notifyTo, busyCalendarIds };
}
