// GET /api/booking/slots: the times a visitor may pick, from the real calendar.
// Candidate times come from the rules in config.ts. Anything busy on the calendar is removed, and so is anything already
// held in the booking database (a booking made seconds ago may not show on the calendar yet).
import { BOOKING } from './config.ts';
import { activeStarts, maybeCleanUp } from './db.ts';
import { getBusy, GoogleError } from './google.ts';
import { getHost, HostConfigError, type Host } from './hosts.ts';
import { syncWithCalendar } from './sync.ts';
import { json, type Ctx } from './http.ts';
import { generateSlots, groupByDate, overlapsBusy } from './time.ts';

const SLOT_MS = BOOKING.slotMinutes * 60_000;

export async function handleSlots({ env, waitUntil }: Ctx): Promise<Response> {
  if (!env.BOOKING_DB) return json(503, { ok: false, error: 'not_set_up' });
  let host: Host;
  try {
    host = getHost(env);
  } catch (e) {
    console.error('booking:', e instanceof Error ? e.message : 'host settings');
    return json(503, { ok: false, error: e instanceof HostConfigError ? e.code : 'not_set_up' });
  }
  const now = Date.now();
  // Retention backstop that runs on traffic (at most every six hours per instance), after the reply.
  maybeCleanUp(env.BOOKING_DB, now, waitUntil);
  const candidates = generateSlots(now, BOOKING);
  if (candidates.length === 0) return json(200, { ok: true, timeZone: BOOKING.timeZone, slotMinutes: BOOKING.slotMinutes, days: [] });

  // From now, not from the first time on offer, so a booking inside the notice period is kept up to date too.
  const first = now;
  const last = candidates[candidates.length - 1].start + SLOT_MS;
  let busy;
  try {
    busy = await getBusy(env, host, first - BOOKING.bufferMinutes * 60_000, last + BOOKING.bufferMinutes * 60_000, BOOKING.slotCacheSeconds);
  } catch (e) {
    // Calendar not connected yet, token refused, or Google down: say so plainly. The page shows the email fallback.
    const reason = e instanceof GoogleError ? e.reason : 'calendar_error';
    console.error('booking: slots could not read the calendar:', reason);
    return json(503, { ok: false, error: 'calendar_unavailable' });
  }

  const bufferMs = BOOKING.bufferMinutes * 60_000;
  // Bookings deleted or moved on the calendar are put right before the held times are read.
  await syncWithCalendar(env, host, env.BOOKING_DB, first, last + bufferMs, busy);
  let held: number[];
  try {
    // Widened by a slot and the buffer, so a booking just outside the list still keeps its break.
    const reach = SLOT_MS + bufferMs;
    held = await activeStarts(env.BOOKING_DB, new Date(first - reach).toISOString(), new Date(last + reach).toISOString(), new Date(now - BOOKING.pendingExpiryMinutes * 60_000).toISOString());
  } catch {
    return json(503, { ok: false, error: 'not_set_up' });
  }
  // A booking held in the database counts as busy, with the same break either side as a calendar event.
  const blocks = [...busy, ...held.map((start) => ({ start, end: start + SLOT_MS }))];
  const open = candidates.filter((s) => !overlapsBusy(s.start, s.start + SLOT_MS, blocks, bufferMs));

  return json(200, { ok: true, timeZone: BOOKING.timeZone, slotMinutes: BOOKING.slotMinutes, days: groupByDate(open) });
}
