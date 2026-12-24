// The booking database (D1 binding BOOKING_DB). Table and index: migrations/booking/0001_init.sql.
// "Active" means pending or confirmed. A partial UNIQUE index allows only one active row per slot start, which is the
// guard that makes a double booking impossible even when two visitors press Book at the same moment.
import { BOOKING } from './config.ts';
import type { D1Like } from './http.ts';

export interface BookingRow {
  id: string;
  created_at: string;
  start_utc: string;
  end_utc: string;
  status: 'pending' | 'confirmed' | 'failed' | 'cancelled';
  name: string;
  email: string;
  company: string;
  answers_json: string;
  meet_url: string | null;
  emailed: number;
}

export const getBooking = (db: D1Like, id: string) => db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first<BookingRow>();

export async function activeStarts(db: D1Like, fromIso: string, toIso: string, staleBeforeIso: string): Promise<number[]> {
  const { results } = await db
    .prepare(
      `SELECT start_utc FROM bookings
       WHERE start_utc >= ? AND start_utc <= ?
         AND (status = 'confirmed' OR (status = 'pending' AND created_at >= ?))`,
    )
    .bind(fromIso, toIso, staleBeforeIso)
    .all<{ start_utc: string }>();
  return results.map((r) => Date.parse(r.start_utc));
}

export interface ConfirmedSlot { id: string; start_utc: string; end_utc: string }

// Confirmed bookings of one host that touch a stretch of time, for the calendar check in sync.ts.
export async function confirmedBetween(db: D1Like, hostId: string, fromIso: string, toIso: string): Promise<ConfirmedSlot[]> {
  const { results } = await db
    .prepare(`SELECT id, start_utc, end_utc FROM bookings WHERE host_id = ? AND status = 'confirmed' AND end_utc > ? AND start_utc < ? ORDER BY start_utc`)
    .bind(hostId, fromIso, toIso)
    .all<ConfirmedSlot>();
  return results;
}

// Both writes apply only if the row still says what was checked.
export const markCancelled = (db: D1Like, row: ConfirmedSlot, nowIso: string) =>
  db.prepare(`UPDATE bookings SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'confirmed' AND start_utc = ?`).bind(nowIso, row.id, row.start_utc).run();

export const moveBooking = (db: D1Like, row: ConfirmedSlot, startIso: string, endIso: string, nowIso: string) =>
  db.prepare(`UPDATE bookings SET start_utc = ?, end_utc = ?, updated_at = ? WHERE id = ? AND status = 'confirmed' AND start_utc = ?`).bind(startIso, endIso, nowIso, row.id, row.start_utc).run();

// A claim that was never finished (the Function stopped part way) must not hold its slot for ever.
export const expireStale = (db: D1Like, nowIso: string, staleBeforeIso: string) =>
  db.prepare(`UPDATE bookings SET status = 'failed', updated_at = ? WHERE status = 'pending' AND created_at < ?`).bind(nowIso, staleBeforeIso).run();

// Per-email limit: only bookings that stand (confirmed, or pending and not yet stale) count. Failed and cancelled rows do not,
// so earlier failures cannot lock a real visitor out. The per-IP limit below still counts everything: failures cost Google and Turnstile calls too.
export async function countByEmail(db: D1Like, emailNorm: string, sinceIso: string, exceptId: string, staleBeforeIso: string): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM bookings
       WHERE email_norm = ? AND created_at >= ? AND id <> ?
         AND (status = 'confirmed' OR (status = 'pending' AND created_at >= ?))`,
    )
    .bind(emailNorm, sinceIso, exceptId, staleBeforeIso)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function countByIp(db: D1Like, ipHash: string, sinceIso: string): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE ip_hash = ? AND created_at >= ?').bind(ipHash, sinceIso).first<{ n: number }>();
  return row?.n ?? 0;
}

export interface ClaimInput {
  id: string;
  hostId: string;
  nowIso: string;
  startIso: string;
  endIso: string;
  name: string;
  email: string;
  emailNorm: string;
  company: string;
  answersJson: string;
  ipHash: string | null;
  userAgent: string;
}

export type ClaimResult = 'claimed' | 'slot_taken' | 'in_progress';

// Another standing booking for the same host whose call, widened by the break (BOOKING.bufferMinutes), touches this one.
// Part of the same statement as the write, so two visitors taking neighbouring times at once cannot both win.
// Stale pending rows are already marked failed by expireStale before a claim, so "pending" here means in flight.
const NO_NEIGHBOUR = `NOT EXISTS (SELECT 1 FROM bookings AS other WHERE other.host_id = ? AND other.id <> ?
  AND other.status IN ('pending','confirmed') AND other.start_utc < ? AND other.end_utc > ?)`;

function neighbourBinds(c: ClaimInput): string[] {
  const bufferMs = BOOKING.bufferMinutes * 60_000;
  return [c.hostId, c.id, new Date(Date.parse(c.endIso) + bufferMs).toISOString(), new Date(Date.parse(c.startIso) - bufferMs).toISOString()];
}

// Takes the slot. The unique index and the neighbour check decide a race: the loser is reported as slot_taken.
export async function claim(db: D1Like, c: ClaimInput, existing: BookingRow | null): Promise<ClaimResult> {
  try {
    if (existing) {
      // Only a failed or cancelled row of this same booking may be tried again. A fresh pending row is another request in flight.
      // The id does not change here, so a UNIQUE error can only come from the slot index: someone else holds the slot.
      let res;
      try {
        res = await db
        .prepare(
          `UPDATE bookings SET status = 'pending', created_at = ?, updated_at = ?, name = ?, email = ?, company = ?, answers_json = ?,
             ip_hash = ?, user_agent = ?, emailed = 0, email_error = NULL, meet_url = NULL, host_id = ?
           WHERE id = ? AND status IN ('failed','cancelled') AND ${NO_NEIGHBOUR}`,
        )
        .bind(c.nowIso, c.nowIso, c.name, c.email, c.company, c.answersJson, c.ipHash, c.userAgent, c.hostId, c.id, ...neighbourBinds(c))
        .run();
      } catch (e) {
        if (/UNIQUE|constraint/i.test(String((e as Error)?.message))) return 'slot_taken';
        throw e;
      }
      if ((res.meta?.changes ?? 0) > 0) return 'claimed';
      // Nothing changed: either another request is handling this booking, or a neighbouring booking blocks it.
      const now = await getBooking(db, c.id);
      return now && (now.status === 'failed' || now.status === 'cancelled') ? 'slot_taken' : 'in_progress';
    }
    const res = await db
      .prepare(
        `INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm, company, answers_json, promo_ack, ip_hash, user_agent, host_id)
         SELECT ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, 1, ?, ?, ? WHERE ${NO_NEIGHBOUR}`,
      )
      .bind(c.id, c.nowIso, c.nowIso, c.startIso, c.endIso, c.name, c.email, c.emailNorm, c.company, c.answersJson, c.ipHash, c.userAgent, c.hostId, ...neighbourBinds(c))
      .run();
    return (res.meta?.changes ?? 0) > 0 ? 'claimed' : 'slot_taken';
  } catch (e) {
    if (!/UNIQUE|constraint/i.test(String((e as Error)?.message))) throw e;
    // Same id means the same booking is already being handled; otherwise another visitor holds this slot.
    const again = await getBooking(db, c.id);
    return again ? 'in_progress' : 'slot_taken';
  }
}

// Returns true only for the request that actually moved the row to confirmed. That request, and only that one, sends the emails,
// so two requests that overlap (a double click, two retries) cannot both send them.
export async function markConfirmed(db: D1Like, id: string, nowIso: string, meetUrl: string | null): Promise<boolean> {
  const res = await db
    .prepare(`UPDATE bookings SET status = 'confirmed', updated_at = ?, meet_url = ? WHERE id = ? AND status IN ('pending','failed')`)
    .bind(nowIso, meetUrl, id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export const markFailed = (db: D1Like, id: string, nowIso: string) =>
  db.prepare(`UPDATE bookings SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'pending'`).bind(nowIso, id).run();

export const markEmailed = (db: D1Like, id: string, emailed: number, error: string | null) =>
  db.prepare('UPDATE bookings SET emailed = ?, email_error = ? WHERE id = ?').bind(emailed, error, id).run();

// Retention: rows go once the call is long past, and the coded IP goes much sooner. Runs after each booking and (throttled) when
// slots are read. migrations/booking/retention.sql holds the same rules as the monthly manual backstop; a test keeps them equal.
export async function cleanUp(db: D1Like, nowMs: number): Promise<void> {
  const cutoff = new Date(nowMs);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - BOOKING.retentionMonths);
  const ipCutoff = new Date(nowMs - BOOKING.ipRetentionDays * 86_400_000).toISOString();
  await db.prepare('DELETE FROM bookings WHERE start_utc < ?').bind(cutoff.toISOString()).run();
  await db.prepare('UPDATE bookings SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < ?').bind(ipCutoff).run();
}

// Traffic-driven backstop: tidy at most once every six hours per running instance. Cheap, and errors never reach the visitor.
const TIDY_EVERY_MS = 6 * 3_600_000;
let lastTidy = 0;
export const resetTidyThrottle = () => { lastTidy = 0; };
export function maybeCleanUp(db: D1Like, nowMs: number, waitUntil?: (p: Promise<unknown>) => void): void {
  if (nowMs - lastTidy < TIDY_EVERY_MS) return;
  lastTidy = nowMs;
  const job = cleanUp(db, nowMs).catch(() => undefined);
  if (waitUntil) waitUntil(job);
}
