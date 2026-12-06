# 3. Consent defaults by region

## Context
Analytics help the business, but privacy law differs by place. Quebec, the EEA, the UK and Switzerland expect a yes before tracking. Elsewhere in Canada an easy opt-out is the usual practice. The region list is a technical reading of a legal question and is not reviewed by a lawyer.

## Decision
- Visitors in opt-in regions, and visitors whose browser sends Global Privacy Control or Do Not Track, see a banner. Nothing from PostHog or Google loads until they Accept. Accept and Reject have equal weight.
- Other visitors get a clear notice with an immediate "Turn off analytics".
- Everyone can reopen the choice from the footer.
- Google Consent Mode starts as denied for everyone. Only analytics measurement is granted, once analytics are on for that visitor. Advertising signals stay denied.
- Every uncertain case fails strict: a failed or odd region lookup, or a Canadian visitor with no region, is treated as opt-in.
- A saved default choice is ignored when Global Privacy Control or Do Not Track is present, so those visitors are asked again.
- Advertiser click ids are removed before PostHog sees an address.

## Consequences
- The region lookup is a Function (`/api/geo`) using Cloudflare's own request data. It runs once per visitor and the answer is cached in the browser.
- More visitors in uncertain cases see a banner than strictly needed. That is the intended direction of error.
- The region list lives in `src/lib/regions.ts` and changes by pull request after the owner or counsel agrees.
- Details: [`../integrations/analytics-consent.md`](../integrations/analytics-consent.md).
