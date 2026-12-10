# Analytics with consent (PostHog and Google Tag Manager)

Switch: `PUBLIC_FEATURE_ANALYTICS=true` (build time). Off by default, and it stays off in Production until the owner flips it (the privacy wording is approved). With it off, the built site is identical to the build without this feature.
The feature does nothing unless a vendor is also configured: `PUBLIC_POSTHOG_KEY` (starts with `phc_`) and/or `PUBLIC_GTM_ID` (`GTM-...`), optionally `PUBLIC_POSTHOG_HOST` (`https://us.i.posthog.com` default, or `https://eu.i.posthog.com`). Set them in Cloudflare Pages settings, never in the repository. Other PostHog hosts (a proxy) are refused until reviewed.

## Who sees what
- **Restricted visitors**: Quebec, the EEA, the UK, Switzerland, Colombia, Nigeria, anyone whose browser sends Global Privacy Control or Do Not Track, and anyone whose region cannot be confirmed. They see a bar across the bottom with the buttons Decline and Accept, identical in size, weight and colour (both use the same button class; keep it that way). Nothing from PostHog or Google is requested until Accept.
- **Everyone else**: analytics are on by default. The same bar says so and has one button, "OK". Turning analytics off is done with "Cookie settings" in the footer, which opens the Decline/Accept choice (a browser test covers it). The 2026-12-09 restyle shortened the wording; it no longer names the tools (the privacy page does), and needs Jason's approval before it goes live. With the cookieless switch on, turning off leaves anonymous page counting running (see "Cookieless counting").
- **Everyone**: "Cookie settings" in the footer reopens the full Accept/Reject choice. Cloudflare Web Analytics, if enabled in the Cloudflare account, is cookieless, aggregate and separate from this feature.
- The region list is in `src/lib/regions.ts`. It is a technical reading of a legal question and has not been reviewed by a lawyer.

## Data flow
1. A visitor with no saved choice: if Global Privacy Control or Do Not Track is on, the banner shows with no request. Otherwise the browser calls `GET /api/geo` (same site, `functions/api/geo.ts`). It answers `{"restricted": true|false}` from Cloudflare's own edge data. Nothing is stored or logged and no third party is called.
2. The answer is cached in the visitor's browser (`hci_region_v1`, 24 hours; a failed lookup 10 minutes), so the function runs once per visitor and not once per page view. Once a choice is saved the function is not called again, unless the cookieless switch is on (then once a day, see "Cookieless counting").
3. The choice is saved in the visitor's browser (`hci_consent_v1`). Nothing about it is sent to us.
4. On consent, the browser loads PostHog (bundled with the site, fetched only after consent) and Google Tag Manager (`googletagmanager.com`). PostHog sends page views and the named events to its cloud host. The page view records the page address, so advertiser click ids (`gclid`, `fbclid` and similar) are removed before sending, both from addresses and from the properties the tool copies them into (`src/lib/strip-click-ids.ts`, tested by `npm run test:analytics`). Campaign fields (`utm_*`) are kept. Google Tag Manager is separate: a tag added there sees the address itself. It uses local storage (no cookies of ours), no autocapture, no session recording, no surveys, no feature-flag requests, and no person profiles for anonymous visitors.
5. Google Consent Mode is set to deny advertising signals and allow analytics measurement only after consent. No advertising tag is part of this feature.

## Failure behaviour (always toward strict)
- Geo call fails, times out, or answers oddly: restricted, banner shown.
- Canadian visitor with no region from Cloudflare: restricted.
- Browser storage blocked: a grant cannot be saved, so it is not applied; the visitor is asked again.
- Switch on but no vendor configured: nothing renders at all.
- PostHog or Tag Manager blocked by the visitor: the site works as normal.

## Withdrawing
Reject, Turn off, or the footer control: PostHog capture is opted out and its anonymous id is reset. With the cookieless switch on, for visitors outside the opt-in regions without GPC or DNT, PostHog then counts page views without an id instead of stopping (see "Cookieless counting"). A loaded Tag Manager cannot be unloaded, so the page reloads without it. Opt-in and opt-out are always paired (`has_opted_out_capturing` is checked before every opt-in).
Events already sent stay in PostHog; deletion is a manual request until a runbook exists.

## Cookieless counting (`PUBLIC_FEATURE_ANALYTICS_COOKIELESS`, off by default)
Needs `PUBLIC_FEATURE_ANALYTICS` and a valid PostHog key; otherwise it does nothing. With it off the built site is unchanged.
- **Who:** only visitors outside the opt-in regions, with no Global Privacy Control or Do Not Track, who turn analytics off (Turn off, Reject, or a saved refusal). Decided once per page, before PostHog is fetched, from the same region check (a failed lookup counts as an opt-in region). Never in an opt-in region, never with a privacy signal: there Reject still loads nothing.
- **What:** PostHog's `cookieless_mode: "on_reject"`. After a refusal PostHog sends page views with the placeholder id `$posthog_cookieless` and stores no id; PostHog's servers turn the day, browser type, IP address and site address into a code that changes daily, then drop the IP. No custom events (`track()` stays consent-only), no Tag Manager, no country (PostHog skips location lookup for these events).
- **Accepting later** switches to normal counting with an id; one page view is sent for the current page so a journey starting there is complete (that page is then counted twice: once anonymously, once with the id).
- **Cost:** with the switch on, a returning visitor with a saved choice calls `/api/geo` once a day (the answer is cached for 24 hours), and a refusing visitor's page views count toward PostHog's free million events.
- **Must be on first in PostHog:** Settings > Web analytics > "Cookieless tracking" (stored as `cookieless_server_hash_mode`). With it off PostHog silently drops every cookieless event (an ingestion warning, `cookieless_team_disabled`). Turn it on before the switch.
- **Wording:** none added. The owner decided (2026-12-07) not to change the banner, notice or privacy policy for this switch, so the pages read the same with it on or off.
- **Tests:** `npm run test:browser` (needs a build with every switch on) checks every case above in Chromium, including that the switch off behaves as before.

## Events
`consent_granted` (category) is sent after an explicit Accept. `consent_withdrawn` is not sent: the visitor has just refused, so counting that would be capturing after the refusal. Other events go through `track()` (`src/lib/track.ts`), verb_noun, no personal data.

## Owner-only steps
1. In PostHog: confirm the data region (US or EU), set the project to discard client IP data, note that session recording and surveys stay off in the site's code whatever the project setting says, set a $0 billing limit on every product (verify a $0 projected bill), choose a retention period.
2. In Google Tag Manager: create the container, and check in Preview mode (Tag Assistant) that the consent defaults arrive as denied before any tag fires. A new tag needs its hosts added here in a new pull request. Each tag must be blocked when consent is withdrawn.
3. In Cloudflare Pages: set `PUBLIC_POSTHOG_KEY`, `PUBLIC_GTM_ID`, and `PUBLIC_FEATURE_ANALYTICS=true` for Preview first. After a preview test, set the Production switch and rebuild. (The privacy wording was approved by the owner on 2026-12-06; `scripts/verify-build.mjs` still fails a strict build if a `[CONFIRM]` mark ever comes back.)
4. Cookieless counting, only if wanted: in PostHog turn on Settings > Web analytics > "Cookieless tracking" and save; then set `PUBLIC_FEATURE_ANALYTICS_COOKIELESS=true` for Preview, test, then Production. To stop: set the switch off and rebuild (the PostHog setting can stay on; it does nothing without the switch).
5. Confirm on a real preview that `request.cf` gives a region for Canadian visitors (a Quebec test). Until then Canadian visitors with no region are treated as restricted.

## Free-tier cost
`/api/geo` counts against the shared 100,000 Function requests a day, once per visitor with no saved choice. PostHog: 1 million events a month free; set the $0 limit.

## Files
`src/lib/analytics-config.ts`, `consent.ts`, `geo.ts`, `regions.ts`; `src/headers/analytics.ts` (registered in `src/headers/index.ts`); `src/components/analytics/Analytics.astro` and `AnalyticsPrivacy.astro`; `functions/api/geo.ts`; `src/integrations/analytics.ts` and `Off.astro` (swap the component for an empty stand-in when the switch is off, because Astro collects a component's script and styles from the import graph even when it is never rendered). Shared files with labelled `analytics` blocks: `src/layouts/Base.astro`, `src/components/Footer.astro`, `src/pages/privacy.astro`, `src/styles/theme.css` (one `@source not` line), `astro.config.mjs` (one line).

## Lessons from building it
- Tailwind and Astro read every source file, rendered or not: a plain word such as "container" in a comment added a CSS class to every page. Keep feature files free of such words or exclude them.
- PostHog's `ip` option is deprecated and does nothing; discarding IP is a project setting.
- Pass settings to the browser script as a JSON blob, not `define:vars` (imports then fail silently).
- A local test server (`wrangler pages dev dist`) mocks `request.cf`, so real region detection still needs a preview check.
- PostHog's `respect_dnt: true` also treats Global Privacy Control as Do Not Track and refuses capture even after `opt_in_capturing()`, so an Accept click would do nothing. Our own check is the single gate (GPC and Do Not Track are opt-in only), so it is set to false.
- PostHog drops events from browsers that look automated (user agent, browser brand list, `navigator.webdriver`), so browser tests must look like an ordinary Chrome.
- PostHog's `reset()` also clears its opt-out flag. On withdrawal call `reset()` first and `opt_out_capturing()` last.
- A saved choice made by default (implied) is read as no choice whenever Global Privacy Control or Do Not Track is present (`readConsent()` in `src/lib/consent.ts`, so every reader agrees): the visitor is asked again. A choice made by clicking Accept stands.
