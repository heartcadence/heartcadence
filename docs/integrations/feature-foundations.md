# Feature foundations

Shared plumbing so each feature can be added, switched off or reverted on its own. None of it changes the live site: with no feature registered, the build is identical to the one before.

## What is here
| File | What it does |
| --- | --- |
| `src/lib/flags.ts` | Reads build-time switches named `PUBLIC_FEATURE_<NAME>`. Only the exact text `true` is on. Anything else, including a typo, is off. |
| `src/lib/track.ts` | `track(event, props)` that does nothing until a feature registers a sink with `setTrackSink()`. Event names are `verb_noun`; properties are plain values and never personal data. Safe to call from any page. |
| `src/lib/csp.ts` | Builds the Content-Security-Policy (CSP) text and swaps it into `dist/_headers`. |
| `src/integrations/headers.ts` | Astro integration that runs the CSP step at the end of every build, whatever build command Cloudflare uses. |
| `src/headers/index.ts` | The list of features that add hosts to the CSP: one line each. Empty today. A feature's own file sits beside it. |
| `scripts/verify-build.mjs` | Fails if `dist/_headers` has two CSP lines on a path, lacks the basics, or allows `unsafe-eval`. |

## How a feature registers
1. Pick a name, for example `BOOKING`. The switch is `PUBLIC_FEATURE_BOOKING`. Nothing to edit in `flags.ts`.
2. Add `src/headers/booking.ts` that default-exports `{ id, sources(env) }`. `sources` returns the hosts to allow (for example `{ 'script-src': ['https://example.com'] }`), and returns `{}` when the switch is off or the feature's settings are missing. Use `flagOn(env, 'BOOKING')`.
3. Register it with one line in `src/headers/index.ts`: `export { default as booking } from './booking';`. A file that is not listed there does nothing, so every change to what the live site may load shows in that one file in review. Deleting the line removes the feature's hosts.
4. A page that needs its own policy returns it from `paths(env)`. The generator then writes a block that starts with `! Content-Security-Policy` (removing the site-wide one) and sets one policy for that path. Two features may not claim the same path; the build fails.
5. In pages, wrap the feature with `featureOn('BOOKING')` so that with the switch off nothing is rendered.

## Rules
- One CSP per path. Browsers enforce every policy they are sent, and Cloudflare joins repeated headers with commas.
- `public/_headers` keeps today's literal policy. If the integration is removed, the site still ships a valid policy without any feature hosts.
- Function responses (`/api/*`) do not get `_headers`; set their headers in the function code.
- The generator fails the build if `/*` does not have exactly one CSP line.

## How to unwind
Features are removed by reverting their own pull request. This foundation is meant to stay: other features import it. If it is ever reverted, the site returns to the literal `public/_headers` policy, and any feature that depends on it must be reverted first.
