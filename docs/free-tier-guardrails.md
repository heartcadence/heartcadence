# Free-tier guardrails

Everything here runs on free plans. Never add a card, upgrade a plan, raise a usage limit or start a trial that converts unless the owner decides and does it. A limit should degrade one feature, never lose a lead.
Figures were read from vendor pages on 2026-12-04. A single sourced claim is unverified until it is checked against the vendor page again, so recheck before each launch. "To confirm" means not yet verified.

| Service | Free limit | What happens at the limit | Source date |
| --- | --- | --- | --- |
| Cloudflare Pages builds | 500 a month, one at a time, 20 minute timeout. Every push to any branch is a build, unless it changes only `docs/`, `.github/`, `tests/` or `README.md`, or its title starts with `[CF-Pages-Skip]` | Builds stop until next month | 2026-11-28 |
| Pages Functions and Workers requests | 100,000 a day, shared across the account | To confirm | 2026-12-03 |
| Workers CPU time | 10 ms per invocation | The request fails | 2026-12-03 |
| D1 database | 5 million rows read and 100,000 rows written a day, 5 GB total, 10 databases | Queries fail until 00:00 UTC | 2026-10-30 |
| Pages files | 20,000 files per site, 25 MiB each | The deploy fails | 2026-11-28 |
| Cron Triggers | Not stated on the pages read | To confirm | not stated |
| GitHub Actions on a public repository | Standard runners are free | n/a | to re-verify |
| PostHog (planned) | 1 million events a month; session replay allowance to confirm | Set a $0 usage limit on every product | to verify on the vendor page |

## Rules that follow
- Batch pushes. Do not push for each small change.
- Keep functions under `functions/api/`. Never add a root `functions/_middleware.ts`: it would run on every request and use the shared quota.
- A consent-region check (`/api/geo`, planned) runs once per new visitor, never per page view.
- New D1 tables are additive and follow the retention pattern in `functions/api/scorecard.ts`.
- Write NOT STATED rather than guessing a limit. Add the service and its limit here before enabling it.
