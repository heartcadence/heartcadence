# heartcadence.com

The website for Heart Cadence Inc., which helps Canadian businesses choose and run their phone, contact centre, network, security and service desk tools. An Astro site, built ahead of time, on Cloudflare Pages, with a few Pages Functions for the scorecard, booking and a region check. Everything runs on free tiers.

**Stack:** Astro 7 (pre-built pages), Tailwind 4, TypeScript, Cloudflare Pages Functions, D1 (SQLite), Gmail and Google Calendar APIs, Cloudflare Turnstile, PostHog (consent-gated).

## Quick start
Use the Node version in `.nvmrc` (Astro refuses older Node 22 releases).

```
npm ci
npm run dev        # http://localhost:4321
npm run build      # writes dist/
node scripts/verify-build.mjs   # checks dist/: headers, canonicals, no secrets
npm run test:booking
npm run test:analytics
```

`npx astro check` reports one known type error in `src/scripts/scorecard.ts`; CI lists it without failing. To try the Functions locally, copy `.dev.vars.example` to `.dev.vars` (dummy values only) and see "Run the tests" in [`docs/integrations/booking.md`](docs/integrations/booking.md).

## Repo map
| Path | What |
| --- | --- |
| `src/pages/`, `src/components/`, `src/layouts/` | Pages and shared blocks. Company facts live in `src/site.ts`. |
| `src/content/` | Blog posts and landing pages (Markdown, checked by `scripts/check-content*.mjs`). |
| `src/lib/`, `src/headers/` | Feature flags, consent logic, and the Content Security Policy (CSP) generator. |
| `functions/` | Pages Functions: `api/scorecard.ts`, `api/geo.ts`, `api/booking/*`, logic in `_lib/booking/`. |
| `migrations/` | D1 schema and retention SQL, run by hand. |
| `tests/` | Booking and analytics tests. |
| `workers/web-stats/`, `tools/` | A separate reporting Worker and offline helper scripts. |

## Feature flags
Features are off by default. Only the exact text `true` turns one on. Set them in Cloudflare Pages settings (Production and Preview are separate), then rebuild.

| Flag | Feature | Read |
| --- | --- | --- |
| `PUBLIC_FEATURE_BOOKING` | On-site booking (`/book-a-call/`, `/api/booking/*`) | Build time and run time |
| `PUBLIC_FEATURE_ANALYTICS` | Consent-gated PostHog and Google Tag Manager; needs a vendor key too | Build time |
| `PUBLIC_FEATURE_BLOG` | Blog pages from `src/content/blog/` | Build time |
| `PUBLIC_FEATURE_LANDING` | Ad landing pages from `src/content/landing/` | Build time |
| `PUBLIC_FEATURE_ANNOUNCEMENT` | Home-page announcement banner from `src/data/announcement.ts` | Build time |

With a flag off, the built pages are identical to a build without the feature. `PUBLIC_BOOKING_URL` is separate: an optional override of the Google Calendar link that `/book-a-call/` shows when on-site booking is off (default in `src/site.ts`). Settings for each feature are listed in its page under [`docs/integrations/`](docs/integrations/).

## How releases work
Work happens on `feat/*` or `chore/*` branches and goes into `dev` by pull request. The maintainer squash-merges, then promotes `dev` to `main`, which is what Production builds. A flag-off merge does not change the live site. To undo a pull request on `dev`, use GitHub's Revert button or `git revert <commit>`. To undo a promotion on `main`, use `git revert -m 1 <merge-commit>`. Details and the pre-push checklist: [`docs/release.md`](docs/release.md).

## Free-tier limits
The free Pages plan allows 500 builds a month, and every push to any branch is a build unless it changes only docs, tests, CI files or this README (see [`docs/release.md`](docs/release.md)). Functions share 100,000 requests a day, so the region check runs once per new visitor, not once per page view. See [`docs/free-tier-guardrails.md`](docs/free-tier-guardrails.md).

## Docs
[`docs/architecture.md`](docs/architecture.md) (how it fits together) · [`docs/decisions/`](docs/decisions/) (why) · [`docs/security.md`](docs/security.md) (controls and reporting) · [`docs/integrations/`](docs/integrations/) (data flows) · [`docs/editing-content.md`](docs/editing-content.md) and [`docs/content-rules.md`](docs/content-rules.md) (writing) · [`docs/lessons.md`](docs/lessons.md).

## Copy rules
Canadian spelling, no em dashes, no exclamation marks, no promises of results. Full rules: [`docs/content-rules.md`](docs/content-rules.md).
