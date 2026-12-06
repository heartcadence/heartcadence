# Architecture

A static site with a few small server functions. Pages are built once and served from Cloudflare's edge. Only four things run code per request, and each is a Cloudflare Pages Function under `functions/api/`.

## Where each piece runs
| Piece | Runs as | Stores or calls |
| --- | --- | --- |
| Pages, blog, landing pages | Static files built by Astro | Nothing at run time |
| Scorecard (`POST /api/scorecard`) | Pages Function | D1 `DB` (`submissions`), Gmail API |
| Booking (`GET /api/booking/slots`, `POST /api/booking/create`) | Pages Function, `functions/_lib/booking/` | D1 `BOOKING_DB` (its own `bookings` table, inside the scorecard database), Google Calendar, Gmail, Turnstile |
| Region check (`GET /api/geo`) | Pages Function | Cloudflare's own request data only |
| Analytics | Browser script, loaded only after consent | PostHog; Google Tag Manager if configured |
| Monthly visitor report | Separate Worker in `workers/web-stats/` | Cloudflare Web Analytics, its own D1 database |

Secrets (Google tokens, Turnstile secret) are Pages settings read by the Functions. Nothing secret reaches the browser. Page settings and flags prefixed `PUBLIC_` are read at build time and are not secrets.

## Request flows
```
Scorecard
  browser -> POST /api/scorecard
     -> honeypot, size and field checks, score worked out again on the server
     -> limit: 5 per coded IP per hour (D1)
     -> INSERT into submissions (D1)
     -> plain-text lead notice with PDF through the Gmail API
     -> UPDATE the row with whether the email went

Booking (flag on)
  page -> GET /api/booking/slots
     -> candidate times from config.ts -> Google free/busy -> remove times held in D1 -> open times
  page -> POST /api/booking/create (a new booking)
     -> same origin, JSON, size, honeypot, field checks
     -> Turnstile -> limits per email and per coded IP
     -> live free/busy for that exact time
     -> claim the slot in D1 (unique index) -> create the Google event
     -> mark confirmed -> emails to the visitor and the owner
  A retry of the same booking is matched by its id and handled first
  (see integrations/booking.md).
  (flag off: both routes answer 404 and /book-a-call/ is the old page)

Analytics
  page loads -> saved choice? apply it
     -> else Global Privacy Control or Do Not Track? show the banner, no request
     -> else cached region? use it : GET /api/geo (once, then cached in the browser)
     -> restricted region: banner, nothing loads until Accept
        other regions: notice with "Turn off", analytics on
  on consent -> PostHog (bundled with the site) and Google Tag Manager (googletagmanager.com)

Content
  Markdown in src/content -> schema check at build -> pages exist only when the BLOG or LANDING flag is on
  CI: scripts/check-content-source.mjs (drafts included) -> build -> scripts/check-content.mjs (built HTML)
```

## Build and headers
`npm run build` produces `dist/`. An Astro integration (`src/integrations/headers.ts`) then rewrites `dist/_headers` so the Content Security Policy lists only the hosts of features that are switched on. Function responses do not get `_headers`, so each Function sets its own headers in code. `scripts/verify-build.mjs` checks the result.

## Why these shapes
See [`decisions/`](decisions/). Data flows and settings for each feature are in [`integrations/`](integrations/). Controls and trust boundaries are in [`security.md`](security.md).
