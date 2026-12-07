# Open decisions

Choices the code makes today that still need a yes. The code runs on the default shown; changing it is a one-line edit in the file named. Remove a row once it is settled.

| Decision | Default in code today | Who decides | Where |
| --- | --- | --- | --- |
| PostHog data region | US (`https://us.i.posthog.com`) unless `PUBLIC_POSTHOG_HOST` says EU | Owner | `src/lib/analytics-config.ts` |
| Canadian visitor with no region | Treated as needing a yes first, until the region field has been seen on a real preview | Maintainer (check on a preview) | `functions/api/geo.ts`, `src/lib/regions.ts` |

## Settled
Booking (owner, 2026-12-07): Monday to Friday, 9 to 5 Eastern, 30-minute calls with a 30-minute break around anything on the calendar, 8 hours notice, up to the 10th business day, a Google Meet link, rows kept 24 months and the coded IP 30 days, both the confirmation email and Google's invitation, the main calendar of the sending account, notices to the existing notify address, and the booking wording, questions and price screen. Details in [`docs/integrations/booking.md`](integrations/booking.md).

## Privacy page
The owner approved the privacy page wording on 2026-12-06 (`src/pages/privacy.astro`, with the analytics part in `src/components/analytics/AnalyticsPrivacy.astro`). It has no `[CONFIRM]` marks. Change it only with the owner's approval.

Open points in the integration guides stay where they are, marked `[CONFIRM]` in [`docs/integrations/`](integrations/).
