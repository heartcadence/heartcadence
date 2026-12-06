# Security

How the site is protected and where the trust boundaries are. This page describes controls that exist in the code and settings. It is not an audit and makes no guarantee.

## Reporting a security issue
Email **info@heartcadence.com** with the word "security" in the subject. Please include what you found, the page or endpoint, and steps to reproduce. Do not include real personal data, and do not test against other people's bookings or submissions. This is a small company and there is no paid bug bounty. Please do not open a public issue for a vulnerability.

## What is trusted
| Boundary | Trusted | Not trusted |
| --- | --- | --- |
| Browser | Nothing it sends | All form fields, headers, scores and times, which are checked again on the server |
| Cloudflare edge | Request region data, TLS, static hosting | n/a |
| Google (Gmail, Calendar) | Availability and event creation, through one OAuth token held as a secret | A calendar that cannot be read is an error, never "free" |
| Cloudflare Turnstile | Its server-side verdict | A token from the browser, which is only a string until verified |
| PostHog, Google Tag Manager | Only after consent, only the hosts the CSP lists | n/a |

## What is protected, and how
| Asset | Control |
| --- | --- |
| Google and Turnstile secrets | Set in Cloudflare Pages settings, never in git. `.env` and `.dev.vars` are git-ignored, only dummy `*.example` files are committed, and CI runs a secrets scan on every pull request. In CI, `scripts/verify-build.mjs` fails a build whose output contains a server secret name. |
| Booking endpoint | For a new booking: same-origin and JSON-only requests, size limit, honeypot field, server-side field checks, Turnstile (fails closed), a limit per email and per coded IP, and a unique index so a slot cannot be booked twice. Off by default: with the flag off, `/api/booking/*` answers 404. |
| Scorecard endpoint | Honeypot field, input and size checks, the score recomputed on the server, and a limit of 5 submissions per hour per coded IP. Header and email-injection characters are stripped from stored and emailed text. |
| Visitor data in D1 | Name, email, company and answers are kept for 24 months. The IP address is stored only in coded (hashed) form and is cleared after 30 days. Clean-up runs as the site is used, with a monthly SQL backstop in `migrations/`. It is not a scheduled job. |
| Pages and scripts in the browser | A Content Security Policy that lists the hosts a page may load from, `frame-ancestors 'none'`, `nosniff`, HSTS and a restrictive Referrer-Policy. Hosts for a feature are added only when its flag is on and the change is reviewed (`src/headers/`). The policy allows inline scripts, which the site's small page scripts use. |
| Function responses | The booking and region Functions set their own security headers and return JSON for every error, because `_headers` does not apply to Functions. |
| Visitor privacy | Analytics load only after consent in opt-in regions and for Global Privacy Control or Do Not Track visitors. Consent Mode starts denied, and advertising signals stay denied. Uncertain cases fail strict. Advertiser click ids are removed before PostHog sees a URL. See [decision 3](decisions/0003-consent-defaults-by-region.md). |
| Switching a feature off | A flag off means pages are built without the feature and booking routes answer 404 ([decision 2](decisions/0002-feature-flags-build-time-and-run-time.md)). |
| Preview addresses | `pages.dev` addresses carry `X-Robots-Tag: noindex`. |
| Supply chain | Dependencies are pinned to exact versions, `npm audit` runs in CI, and GitHub Actions are pinned to commit ids with read-only permissions. Scripts may load only from the hosts in the CSP: this site, Cloudflare Web Analytics, Turnstile (booking), and, when analytics are configured, PostHog's assets host and Google Tag Manager. PostHog's own code is bundled with the site. |

## Reviewing changes
By the project's release process, changes arrive as pull requests that the maintainer reviews, and the owner approves privacy and pricing wording before a feature goes live. The checklist is in [`release.md`](release.md).

## Out of scope
- The security of Cloudflare, Google, PostHog and GitHub themselves, and of anyone's account with them.
- Volume attacks (denial of service) against the shared free-tier infrastructure.
- Social engineering of staff, and the devices or networks of staff and visitors.
- Content in third-party sites we link to.
- Reports that only say a tool found a missing header or a version string with no demonstrated impact.
