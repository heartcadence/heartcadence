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

// A claim that was never finished (the Function stopped part way) must not hold its slot for ever.
export const expireStale = (db: D1Like, nowIso: string, staleBeforeIso: string) =>
  db.prepare(`UPDATE bookings SET status = 'failed', updated_at = ? WHERE status = 'pending' AND created_at < ?`).bind(nowIso, staleBeforeIso).run();

export async function countByEmail(db: D1Like, emailNorm: string, sinceIso: string, exceptId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM bookings WHERE email_norm = ? AND created_at >= ? AND id <> ?')
    .bind(emailNorm, sinceIso, exceptId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function countByIp(db: D1Like, ipHash: string, sinceIso: string): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE ip_hash = ? AND created_at >= ?').bind(ipHash, sinceIso).first<{ n: number }>();
  return row?.n ?? 0;
}

export interface ClaimInput {
  id: string;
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

// Takes the slot. The unique index decides a race: the loser's insert fails and is reported as slot_taken.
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
             ip_hash = ?, user_agent = ?, emailed = 0, email_error = NULL, meet_url = NULL
           WHERE id = ? AND status IN ('failed','cancelled')`,
        )
        .bind(c.nowIso, c.nowIso, c.name, c.email, c.company, c.answersJson, c.ipHash, c.userAgent, c.id)
        .run();
      } catch (e) {
        if (/UNIQUE|constraint/i.test(String((e as Error)?.message))) return 'slot_taken';
        throw e;
      }
      return (res.meta?.changes ?? 0) > 0 ? 'claimed' : 'in_progress';
    }
    await db
      .prepare(
        `INSERT INTO bookings (id, created_at, updated_at, start_utc, end_utc, status, name, email, email_norm, company, answers_json, promo_ack, ip_hash, user_agent)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .bind(c.id, c.nowIso, c.nowIso, c.startIso, c.endIso, c.name, c.email, c.emailNorm, c.company, c.answersJson, c.ipHash, c.userAgent)
      .run();
    return 'claimed';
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

// Retention: rows go once the call is long past, and the coded IP goes much sooner. Run after each booking.
export async function cleanUp(db: D1Like, nowMs: number): Promise<void> {
  const cutoff = new Date(nowMs);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - BOOKING.retentionMonths);
  const ipCutoff = new Date(nowMs - BOOKING.ipRetentionDays * 86_400_000).toISOString();
  await db.prepare('DELETE FROM bookings WHERE start_utc < ?').bind(cutoff.toISOString()).run();
  await db.prepare('UPDATE bookings SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < ?').bind(ipCutoff).run();
}
