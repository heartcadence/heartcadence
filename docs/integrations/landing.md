# Ad landing pages

Switch: `PUBLIC_FEATURE_LANDING=true` (build time). Off by default. With it off, no `/lp/` page is built and the rest of the site is identical to a build without this feature (checked by comparing the built files).

## What it adds
- One page per Markdown file in `src/content/landing/`. The file name is the address: `certificate-keys.md` becomes `/lp/certificate-keys/`. The fields are listed in `docs/integrations/content-collections.md`. A missing or invalid field fails the build.
- A simplified header for ad pages (`variant: focused`, the default): logo and light/dark switch only, with no menu, no French link and no header button, so the page has one thing to click. `variant: standard` keeps the normal header. With `PUBLIC_FEATURE_ANNOUNCEMENT` on, a visitor who came from the home banner (`?via=home-banner`) sees the full menu on a focused page (`docs/integrations/announcement.md`). The footer, with the privacy link and Cookie settings, is the same on every page.
- One main call to action, shown twice (under the intro and at the end). By default it goes to the booking page `/book-a-call/`. The booking logic is not touched.
- Optional design parts, set in the page file: a line above the heading, a figure panel, a dated timeline with bars, a numbered checklist beside the sections, and a closing panel with the second button (`src/components/landing/LandingTimeline.astro` and `LandingPage.astro`, scoped styles only, light and dark). A page that sets none of them looks as before. The design was made in Claude Design (project "HCI certificate readiness landing page"); the components in this repository are the source of truth.
- `noindex` by default, so ad pages stay out of search results and out of the sitemap. A page meant for search says `noindex: false` in its file: it then has no robots meta tag and is listed in the sitemap. `src/lib/landing-index.mjs` reads that line for the sitemap filter in `astro.config.mjs`. Only `certificate-readiness` is open to search (owner decision, December 7, 2026).
- The first page is `src/content/landing/certificate-readiness.md` (`/lp/certificate-readiness/`), for the certificate and post-quantum campaign. Copy the template below to start another.

## Template
```
---
title: "Placeholder: the promise from the ad"
description: "Placeholder: one or two plain sentences that repeat the ad promise. Between 50 and 160 characters."
campaign: placeholder-campaign
ctaLabel: Book a promotional free call
sections:
  - heading: Placeholder heading
    body: "Placeholder paragraph.\n\nPlaceholder second paragraph."
---
```
In the body text, a blank line starts a new paragraph (inside quotes it is written as backslash n twice). Write the copy to the checklist in `docs/integrations/content-seo-checklist.md` (landing section) and the brand voice rules: plain language, short sentences, no promises of wins, no pricing wording, the call is a "promotional free call".

## Campaign attribution
`src/lib/attribution.ts` reads the standard campaign fields from the address (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`). The page script passes them, with the page's `campaign` and `variant`, to `track()` as `cta_clicked` when the button is clicked. Page opens are not tracked by this feature: the analytics tool's own page view already records the address with its `utm_*` fields once consent is in place. (A separate page-open event was tried and dropped: the analytics tool loads after the page, so the event would almost always be lost.)
- **Nothing is sent without consent.** The script reads nothing unless the visitor has agreed to analytics (`hasAnalyticsConsent()`), and `track()` drops every call while no analytics sink is registered. With analytics off, this feature does nothing in the browser.
- Each field is sent only if it is plain text up to 100 characters. Anything else is dropped.
- The value of an advertiser click id (`gclid`, `fbclid` and similar) is not sent by this feature's events. Only the kind (`click_id_type`) is. The analytics tool's own automatic page view does record the full page address, so `src/lib/strip-click-ids.ts` removes click ids from every address, and drops the properties the tool copies them into (`gclid`, `$session_entry_gclid`, `$initial_gclid` and the like), before the tool sends anything. The tool keeps its own copy in this browser's local storage, which is never sent (`before_send` in `Analytics.astro`; test with `npm run test:analytics`). Campaign fields (`utm_*`) are kept. `[CONFIRM]`: if the owner later needs the value for offline conversion matching, that is a separate decision with a privacy page update.
- Nothing is stored in the browser by this feature.
- `[CONFIRM]` on a real preview once analytics is live: the click leaves the page straight away, so check that `cta_clicked` reaches the analytics tool before the page unloads.

## Shared files touched (small labelled `landing` blocks)
`src/layouts/Base.astro` (the `variant` prop), `src/components/Header.astro` (hides the menu and button when focused), `src/styles/theme.css` (`@source not` lines so Tailwind does not read landing files), `astro.config.mjs` (sitemap filter: `/lp/` pages only when their file says `noindex: false`). New files: `src/pages/lp/[slug].astro`, `src/components/landing/LandingPage.astro`, `src/components/landing/LandingTimeline.astro`, `src/lib/landing.ts`, `src/lib/landing-index.mjs`, `src/lib/attribution.ts`.

## Checking
`PUBLIC_FEATURE_LANDING=true npm run build`, then `node scripts/check-content.mjs`. It checks one h1, canonical, title and description, headings, image alt text, link text, brand voice, that no noindex page is in the sitemap, and that a landing page with `noindex: false` is in it. It reports any landing page open to search. `verify-build.mjs` also fails if any page in the sitemap is marked noindex.

## Free-tier cost
Static pages only. No function calls, no new host in the Content Security Policy, no third-party images or fonts. Hero images must be files on this site.

## Turn it on
1. Add a real page, review its copy, and check it on a Preview build with `PUBLIC_FEATURE_LANDING=true` set for Preview only.
2. Before any ad runs: analytics wording approved (see `analytics-consent.md`), and the privacy page states what ad tracking collects.
3. Set the Production switch and rebuild.

## Unwind
Set `PUBLIC_FEATURE_LANDING` to anything other than `true` and rebuild: every `/lp/` page disappears. To remove the code, revert the pull request. The content files and the schema from the content-collections change stay.

A copy-and-fill template is in `docs/templates/landing-page.md`. The rules for writing a page are in `docs/content-rules.md`.
