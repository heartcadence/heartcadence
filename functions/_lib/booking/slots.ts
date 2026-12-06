// GET /api/booking/slots: the times a visitor may pick, from the real calendar.
// Candidate times come from the rules in config.ts. Anything busy on the calendar is removed, and so is anything already
// held in the booking database (a booking made seconds ago may not show on the calendar yet).
import { BOOKING } from './config.ts';
import { activeStarts } from './db.ts';
import { getBusy, GoogleError } from './google.ts';
import { json, type Ctx } from './http.ts';
import { generateSlots, groupByDate, overlapsBusy } from './time.ts';

const SLOT_MS = BOOKING.slotMinutes * 60_000;

export async function handleSlots({ env }: Ctx): Promise<Response> {
  if (!env.BOOKING_DB) return json(503, { ok: false, error: 'not_set_up' });
  const now = Date.now();
  const candidates = generateSlots(now, BOOKING);
  if (candidates.length === 0) return json(200, { ok: true, timeZone: BOOKING.timeZone, slotMinutes: BOOKING.slotMinutes, days: [] });

  const first = candidates[0].start;
  const last = candidates[candidates.length - 1].start + SLOT_MS;
  let busy;
  try {
    busy = await getBusy(env, first - BOOKING.bufferMinutes * 60_000, last + BOOKING.bufferMinutes * 60_000, BOOKING.slotCacheSeconds);
  } catch (e) {
    // Calendar not connected yet, token refused, or Google down: say so plainly. The page shows the email fallback.
    const reason = e instanceof GoogleError ? e.reason : 'calendar_error';
    console.error('booking: slots could not read the calendar:', reason);
    return json(503, { ok: false, error: 'calendar_unavailable' });
  }

  let held: number[];
  try {
    held = await activeStarts(env.BOOKING_DB, new Date(first).toISOString(), new Date(last).toISOString(), new Date(now - BOOKING.pendingExpiryMinutes * 60_000).toISOString());
  } catch {
    return json(503, { ok: false, error: 'not_set_up' });
  }
  const heldSet = new Set(held);
  const bufferMs = BOOKING.bufferMinutes * 60_000;
  const open = candidates.filter((s) => !heldSet.has(s.start) && !overlapsBusy(s.start, s.start + SLOT_MS, busy, bufferMs));

  return json(200, { ok: true, timeZone: BOOKING.timeZone, slotMinutes: BOOKING.slotMinutes, days: groupByDate(open) });
}
