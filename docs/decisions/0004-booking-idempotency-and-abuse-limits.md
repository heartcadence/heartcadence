# 4. Booking: server-side idempotency and abuse limits

## Context
Booking is a public form that creates a calendar event and sends email from a real mailbox. Visitors double-click, retry on bad connections and press Book at the same moment as someone else. Bots will find any open form. Cloudflare D1 and Google give no transaction across both.

## Decision
- **One id per booking.** The id is derived deterministically from the booking details, and is used as both the Google event id and the database key. A retry reaches the same event instead of creating a second one.
- **The database settles races.** A partial unique index allows one pending or confirmed row per host and slot. The loser gets a clear "taken" answer.
- **Unfinished work frees itself.** A claim that never reaches confirmed expires after a few minutes, and a failure after the claim marks the row failed.
- **Retries check Google first.** If an event with that id already exists, the booking is treated as done. The confirmed mark is conditional, so two overlapping requests cannot both send emails.
- **Availability is read from the calendar** each time a booking is made. The cached slot list is only a guide.
- **Turnstile is checked on the server** and fails closed when its secret is missing or Cloudflare cannot be reached.
- **Limits** per email per day and per coded IP per hour, in `functions/_lib/booking/config.ts`.

## Consequences
- A failed Google call never leaves a slot locked, and a visitor is not told "booked" before the event exists.
- Emails are recorded as sent or failed. A failed email does not undo the booking.
- The limits are small and fixed in code. Changing one is a reviewed pull request.
- Details and failure modes: [`../integrations/booking.md`](../integrations/booking.md).
