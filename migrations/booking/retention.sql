-- Retention clean-up for bookings. Same rules as cleanUp() in functions/_lib/booking/db.ts (a test keeps them equal).
-- Run monthly against hci-scorecards and hci-scorecards-dev (where the bookings table lives) as a backstop, alongside
-- migrations/scorecards/retention.sql. This file touches only the bookings table. The site also tidies up as it runs.
--   wrangler d1 execute <database> --remote --file migrations/booking/retention.sql   (or paste into the dashboard console)
DELETE FROM bookings WHERE start_utc < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-24 months');
UPDATE bookings SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days');
