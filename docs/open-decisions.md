# Open decisions

Choices the code makes today that still need a yes. The code runs on the default shown; changing it is a one-line edit in the file named. Remove a row once it is settled.

| Decision | Default in code today | Who decides | Where |
| --- | --- | --- | --- |
| Booking days | Monday to Friday; weekends never offered | Owner | `functions/_lib/booking/config.ts` (`weekdaysOnly`) |
| Gap around existing calendar events | 0 minutes, so calls can be back to back | Owner | `config.ts` (`bufferMinutes`) |
| Video or phone call | Every booking gets a Google Meet link | Owner | `config.ts` (`addMeetLink`) |
| Booking retention | Rows deleted 24 months after the call date; coded IP cleared after 30 days | Owner | `config.ts`, `migrations/booking/retention.sql` |
| PostHog data region | US (`https://us.i.posthog.com`) unless `PUBLIC_POSTHOG_HOST` says EU | Owner | `src/lib/analytics-config.ts` |
| Canadian visitor with no region | Treated as needing a yes first, until the region field has been seen on a real preview | Maintainer (check on a preview) | `functions/api/geo.ts`, `src/lib/regions.ts` |

## Privacy page
The owner approved the privacy page wording on 2026-12-06 (`src/pages/privacy.astro`, with the analytics part in `src/components/analytics/AnalyticsPrivacy.astro`). It has no `[CONFIRM]` marks. Change it only with the owner's approval.

Open points in the integration guides stay where they are, marked `[CONFIRM]` in [`docs/integrations/`](integrations/).
