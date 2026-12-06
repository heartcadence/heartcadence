-- Bookings: record which host a booking belongs to, and make the double-booking guard per host.
-- Run ONCE per database, after 0001_init.sql (the ALTER below cannot be repeated). Never run 0001 again afterwards. Same procedure as 0001:
--   wrangler d1 execute <database> --remote --file migrations/booking/0002_host.sql   (or paste into the dashboard console)
-- Existing rows get host 'default', which is the one host used until BOOKING_HOSTS is set.
-- With one host the new index behaves exactly like the old one: one active booking per start time.
ALTER TABLE bookings ADD COLUMN host_id TEXT NOT NULL DEFAULT 'default';
DROP INDEX IF EXISTS uq_bookings_active_slot;
CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_active_host_slot ON bookings (host_id, start_utc) WHERE status IN ('pending', 'confirmed');
