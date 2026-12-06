# 2. Feature flags: build time and run time

## Context
Features (booking, analytics, blog, landing pages) are merged into `dev` before they are ready to go live. A merge must not change the live site by itself, and a bad feature must be easy to switch off.

## Decision
Each feature has a `PUBLIC_FEATURE_<NAME>` setting, off by default. Only the exact text `true` turns it on, so a typo can never enable a feature (`src/lib/flags.ts`). Pages and the Content Security Policy (CSP) read the flag when the site is built. With a flag off, the built pages are meant to be identical to a build without the feature, and each feature pull request is checked that way.

Booking is also read at run time by its Functions, which answer 404 unless the flag is `true`. Server routes cannot be left out of a build, so the check lives in the handler.

Shared files take only small `BEGIN` and `END` labelled blocks, so one feature can be removed without touching another.

## Consequences
- Changing a flag needs a new build, and Preview and Production are set separately.
- Switching a feature off is a settings change plus a rebuild. Reverting the code is a second, separate step.
- Booking reads one variable twice: when the site is built and when its Functions run. A new deployment applies it to both, so the page and the API cannot disagree.
- Flags are not permanent. Once a feature has been live and stable, its flag and flag-off branch can be deleted.
- The analytics flag alone does nothing: a vendor key must also be set.
