# 1. Pages Functions and D1 on free tiers

## Context
The site needs a little server code: store scorecard answers, send lead emails, read calendar availability, answer a region check. It must cost nothing, and a free limit must never lose a lead.

## Decision
The static site is served by Cloudflare Pages. Server code is Pages Functions under `functions/api/`, in the same repository and deployed by the same build. Data is in D1 (SQLite) and email goes through the Gmail API. There is no separate site Worker, no root `_middleware`, and no paid plan. One Worker exists for the monthly visitor report (`workers/web-stats/`), and it does not serve the site.

## Consequences
- One repository, one deploy, and a branch preview carries its Functions with it.
- Functions share 100,000 requests a day and 10 ms of CPU each, so code stays small and `/api/geo` runs once per new visitor.
- D1 has daily read and write limits. Queries fail past them, so Functions must return a clear JSON error and tell visitors to email instead.
- `_headers` does not apply to Function responses. Each Function sets its own security headers.
- Preview builds run real Functions with their own D1 databases. Check which mailbox and addresses a preview will email before testing (see [`../release.md`](../release.md)).
- Moving off Pages later means moving routes, not rewriting logic: handlers are plain `Request` to `Response` functions, and booking keeps its logic in `functions/_lib/booking/`.
- Limits are recorded with their source date in [`../free-tier-guardrails.md`](../free-tier-guardrails.md).
