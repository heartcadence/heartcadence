# Lessons

Add an entry when a detour ends in a fix, so it is not repeated. One short block each: what happened, the fix, how to avoid it.

## Cloudflare Pages
- **`_headers` does not apply to Pages Function responses.** It covers static files only. Security headers for `/api/*` must be set in the function code. Verified 2026-12-04: a live scorecard response carried no CSP.
- **Limits for `_headers`:** 100 rules, 2,000 characters per line. `scripts/verify-build.mjs` checks both.
- **A push to any branch is a build unless it changes only skipped paths.** See `docs/release.md` and `docs/free-tier-guardrails.md`.
- **Keep preview addresses out of search results with host-scoped rules only.** `X-Robots-Tag: noindex` goes under `https://:project.pages.dev/*` and `https://:version.:project.pages.dev/*` in `public/_headers` (the form Cloudflare documents). Never under `/*`: that would also hide the live site. `scripts/verify-build.mjs` fails if it is.

## Node and Astro
- **A green local build can hide a Node problem.** Astro 7.4.14 refuses Node 22 below 22.23.4 but skips the check on Node 24. Build on the exact version in `.nvmrc`, and call `node node_modules/astro/bin/astro.mjs build` directly: npm shims on Windows may run a different Node than the one you started.
- **`@astrojs/check` accepts TypeScript 5 or 6 only.** Do not install TypeScript 7 until it does.
- **Tailwind 4 scans every file that git does not ignore.** Notes containing words like "static" or "visible" can add CSS classes to a local build. Compare builds made from `git archive` of committed files, not from a working folder.

## Windows and cloud-synced folders
- **A transient `EBUSY` or `EPERM` during `npm ci` is the sync client locking a file.** Retry once. If it persists, rebuild from a clean copy outside the synced folder.
- **Git converts line endings on Windows** (`core.autocrlf`). Ignore CRLF when comparing built output.
- **Local D1 files and `.dev.vars` can sync to a cloud drive.** Use dummy secrets and no real leads locally.

## Process
- **Prove a check by inducing its failure once** (a junk value, not an empty one). `scripts/verify-build.mjs` was proved this way: a missing headers file, an over-long line, too many rules, a duplicate canonical, a visible scorecard and a leaked secret name each fail it.
- **A PR opened without `--base dev` targets production.** The default branch is `main`.
