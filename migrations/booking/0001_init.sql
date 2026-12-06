-- Bookings (feature B5). Lives in the scorecard databases: hci-scorecards (production), hci-scorecards-dev (preview), through
-- its own binding BOOKING_DB. Creates only the bookings table and its indexes; never touches the scorecard table.
-- Additive only: this file creates new things and never changes or drops existing ones.
-- Apply to each database with: wrangler d1 execute <database> --remote --file migrations/booking/0001_init.sql
-- (or paste the file into the D1 dashboard console). Every statement is IF NOT EXISTS, so running it twice is safe.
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
  email_error TEXT,
  -- Which host took the booking. One host named 'default' until BOOKING_HOSTS is set (see docs/integrations/booking.md).
  host_id TEXT NOT NULL DEFAULT 'default'
);
-- One active booking per host per start time (with one host: one per start time).
CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_active_host_slot ON bookings (host_id, start_utc) WHERE status IN ('pending', 'confirmed');
CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings (email_norm, created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_ip ON bookings (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_start ON bookings (start_utc);
