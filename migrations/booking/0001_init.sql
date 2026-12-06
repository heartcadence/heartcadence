-- Bookings (feature B5). D1 databases: hci-bookings (production), hci-bookings-dev (preview). Binding name: BOOKING_DB.
-- Additive only: this file creates new things and never changes or drops existing ones.
-- Apply to each database, then 0002_host.sql, with: wrangler d1 execute <database> --remote --file migrations/booking/0001_init.sql
-- (or paste the file into the D1 dashboard console). Run 0001 once, then 0002 once. Do not run 0001 again after 0002: it would put the old one-column index back next to the per-host one.
-- This project keeps no Wrangler config file in its root, so `wrangler d1 migrations apply` (which reads its folder from one) is not used.
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  start_utc TEXT NOT NULL,
  end_utc TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_norm TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  answers_json TEXT NOT NULL DEFAULT '{}',
  promo_ack INTEGER NOT NULL DEFAULT 0,
  meet_url TEXT,
  ip_hash TEXT,
  user_agent TEXT,
  emailed INTEGER NOT NULL DEFAULT 0,
  email_error TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_active_slot ON bookings (start_utc) WHERE status IN ('pending', 'confirmed');
CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings (email_norm, created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_ip ON bookings (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_start ON bookings (start_utc);
