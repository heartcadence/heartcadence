# Open decisions

Choices the code makes today that still need a yes. The code runs on the default shown; changing it is a one-line edit in the file named. Remove a row once it is settled.

| Decision | Default in code today | Who decides | Where |
| --- | --- | --- | --- |
| Booking days | Monday to Friday; weekends never offered | Owner | `functions/_lib/booking/config.ts` (`weekdaysOnly`) |
| Gap around existing calendar events | 0 minutes, so calls can be back to back | Owner | `config.ts` (`bufferMinutes`) |
| Video or phone call | Every booking gets a Google Meet link | Owner | `config.ts` (`addMeetLink`) |
| Booking retention | Rows deleted 24 months after the call date; coded IP cleared after 30 days | Owner | `config.ts`, `migrations/booking/retention.sql`, `src/components/booking/BookingPrivacy.astro` |
| PostHog data region | US (`https://us.i.posthog.com`) unless `PUBLIC_POSTHOG_HOST` says EU | Owner | `src/lib/analytics-config.ts` |
| Canadian visitor with no region | Treated as needing a yes first, until the region field has been seen on a real preview | Maintainer (check on a preview) | `functions/api/geo.ts`, `src/lib/regions.ts` |
| Turnstile wording | Privacy text says Turnstile checks the browser and receives the IP address; check against Cloudflare's own page | Owner | `BookingPrivacy.astro` |
| Calendar invitation sender | Privacy text says Google sends the invitation; check it comes from the calendar the event is on | Owner | `BookingPrivacy.astro` |

## Marks on the privacy page
The draft privacy wording shows short `[CONFIRM: ...]` marks. They are the launch gate: `scripts/verify-build.mjs` fails a strict build while any remain, and the booking guard fails a Production build until the booking wording is approved. What each mark means is written in the comments at the top of `src/components/privacy/PrivacyDetails.astro` and `src/components/analytics/AnalyticsPrivacy.astro`.

Open points in the integration guides stay where they are, marked `[CONFIRM]` in [`docs/integrations/`](integrations/).
