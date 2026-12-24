// Keeps confirmed bookings in step with changes made by hand on the calendar (an event deleted or moved there).
// There is no timer and no notification from Google: a booking is checked when someone reads the slot list or books a time
// near it. A booking whose whole time is still busy on the calendar is not asked about, so a normal day costs no extra calls.
// The rule when in doubt: change nothing, so a slot is never opened on a guess.
import { confirmedBetween, markCancelled, moveBooking, type ConfirmedSlot } from './db.ts';
import { getEventState, type BusyBlock, type EventState } from './google.ts';
import type { Host } from './hosts.ts';
import type { D1Like, Env } from './http.ts';

// A Function on the free plan may make only 50 outside calls per request.
const MAX_CHECKS = 10;

// Is all of [start, end) busy? Busy blocks may touch or overlap each other.
function covered(start: number, end: number, busy: BusyBlock[]): boolean {
  let reached = start;
  for (const b of [...busy].sort((a, c) => a.start - c.start)) {
    if (b.start > reached) break;
    if (b.end > reached) reached = b.end;
  }
  return reached >= end;
}

// Looks at confirmed bookings touching [fromMs, toMs). "busy" is what free/busy just said for that stretch.
export async function syncWithCalendar(env: Env, host: Host, db: D1Like, fromMs: number, toMs: number, busy: BusyBlock[]): Promise<void> {
  try {
    const rows = await confirmedBetween(db, host.id, new Date(fromMs).toISOString(), new Date(toMs).toISOString());
    const doubtful = rows.filter((r) => !covered(Date.parse(r.start_utc), Date.parse(r.end_utc), busy)).slice(0, MAX_CHECKS);
    const checked = await Promise.all(
      doubtful.map(async (row): Promise<[ConfirmedSlot, EventState | null]> => {
        try {
          return [row, await getEventState(env, host, row.id)];
        } catch (e) {
          console.error('booking: could not check an event on the calendar:', e instanceof Error ? e.message : 'error');
          return [row, null];
        }
      }),
    );
    const nowIso = new Date(Date.now()).toISOString();
    // Cancellations first, so a booking moved into a time just freed can take it.
    for (const [row, state] of checked) if (state?.gone) await markCancelled(db, row, nowIso);
    for (const [row, state] of checked) {
      if (!state || state.gone || (state.startIso === row.start_utc && state.endIso === row.end_utc)) continue;
      // Refused when another booking already starts then (two events at one time on the calendar). The row stays as it was.
      await moveBooking(db, row, state.startIso, state.endIso, nowIso).catch(() => console.error('booking: a moved event clashes with another booking; its row was not changed'));
    }
  } catch {
    console.error('booking: calendar sync failed; bookings left as they were');
  }
}
