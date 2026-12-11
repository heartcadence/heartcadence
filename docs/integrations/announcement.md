# Announcement banner

Switch: `PUBLIC_FEATURE_ANNOUNCEMENT=true` (build time). Off by default. With it off, the built site is identical to a build without this feature (checked by comparing the built files).

## What it adds
- A one-line banner above the header on the home page: a short message and one link. It is part of the page's HTML, so its space is there from the first paint (no layout shift). Navy on the light theme, a raised navy strip on the dark theme. No dismiss button, no cookies, no storage, no click tracking.
- The text lives in `src/data/announcement.ts`: `message`, `linkLabel`, `href` and an optional `endDate` (`YYYY-MM-DD`, Eastern). After the end date the banner is left out of the next build. Set the entry to `null` to show nothing. A wording change is a content change: get the owner's approval first and follow `docs/content-rules.md`.
- Only the home page shows it today. Another page opts in by passing `announcement` to `Base` (`<Base ... announcement>`).

## Landing menu for banner visitors
The banner's link gets `?via=home-banner` added. On a landing page with the focused header (`variant: focused`), that hint shows the full site menu and the header button, because the visitor came from the site and may want to keep browsing. Visitors from ads, search or a direct link keep the focused header with one thing to click.
- How: a tiny script in the page head (`src/lib/announcement.ts`, like the theme script) adds a class to the page when the address says `via=home-banner`; a one-line style hides the menu without it. Without JavaScript the page keeps its focused look.
- The hint is not stored or sent anywhere. The canonical address stays the clean one, without `?via`.
- The menu is built into focused pages only while this switch is on. With it off, focused pages are exactly as before.
- Known gap: the header and menu "Book a call" links go to `/book-a-call/` without the page's `?from=` source; the page's own buttons keep it.

## Shared files touched (small labelled `announcement` blocks)
`src/layouts/Base.astro` (the `announcement` prop, the banner, and the head script and style on focused pages), `src/components/Header.astro` (builds the menu on focused pages when the switch is on, marked `data-via-nav`), `src/pages/index.astro` (opts in), `src/styles/theme.css` (`@source not` lines so Tailwind does not read the banner files). New files: `src/data/announcement.ts`, `src/lib/announcement.ts`, `src/components/announcement/AnnouncementBar.astro`.

## Checking
The switch is on in the CI build with every switch on. `scripts/check-flags-built.mjs` reports when the home page has no banner, fails if the banner style is malformed, and fails if a built landing page has no menu for banner visitors.

## Turning it off
Set `PUBLIC_FEATURE_ANNOUNCEMENT` to anything other than `true` and rebuild, or set the entry to `null`. To remove the code, revert the pull request.
