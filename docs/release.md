# Release guide

Read this before any push or pull request. It is short on purpose.

## Who does what
- Contributors (people or AI sessions) work on a branch named `feat/*` or `chore/*` and open a pull request (PR) into `dev`.
- The maintainer reviews, approves and squash-merges the PR into `dev`, and promotes `dev` to `main`.
- The owner reviews before go-live, approves privacy and pricing wording, and agrees when a feature is switched on.
- Contributors and AI sessions never push to `main` or `dev`, never force-push, and never merge. Only the maintainer merges and promotes.

## Rules that save money and trouble
- **A push to any branch is a Cloudflare Pages build, unless it changes only skipped paths.** The free plan has 500 a month. The project's build watch paths leave out `docs/`, `.github/`, `tests/` and `README.md`. Work locally, push once when finished, and keep fix pushes to about five per PR. Opening a PR costs no build. GitHub Actions runs (see `.github/workflows/ci.yml`) are separate and free on a public repository.
- **To skip a build on purpose, start the commit or squash title with `[CF-Pages-Skip]`.** Use it only when the built site does not change. Do not use `[skip ci]`, `[ci skip]` or similar tags: GitHub Actions skips its checks for those too, so a required check stays Pending.
- **The default branch is `main`, not `dev`.** Always open PRs with `gh pr create --base dev`. A PR opened without `--base dev` targets production.
- **The repository is public.** Never commit secrets, `.env` or `.dev.vars` files, account ids, personal file paths, private repository names, lead data or private business details.
- **Stage named files only** (`git add path/to/file`). Never `git add .`, `git add -A` or `git add docs/`.
- **One piece of work, one branch, one PR.** Branch from the latest `origin/dev` after a `git fetch`.

## Before asking to push
1. `npm ci` then `npm run build` on the Node version in `.nvmrc`. Astro refuses older Node 22 releases, and a newer local Node can hide that, so check the exact version (`node -v`).
2. `node scripts/verify-build.mjs` passes. It checks the built `dist/` folder (headers file present and within limits, one canonical link per page, scorecards hidden, no secrets in the build).
3. `npx astro check` has no new errors. The starting count is recorded in the CI workflow. Do not add to it.
4. A secrets scan is clean (CI runs gitleaks; locally `gitleaks git` and `gitleaks dir`).
5. Compare the built `dist/` with a baseline built on the same Node from `origin/dev`. Ignore line endings, sitemap timestamps and the hashed names of CSS and JS files. For a PR that claims "no visible change", every page should match.
6. For visible changes, look at the pages at 390 px and 1280 px wide, in light and dark.

## PR description checklist
- What changed, and which shared files it touches.
- How to see it and what to check.
- Free-tier impact (builds, requests, storage).
- Owner-only steps (anything needing Cloudflare, Google or GitHub admin rights).
- **How to unwind**: what a revert restores, what survives it, and any commands (a database change gets its export and `DROP` commands written out here, not run).
- The line: "To re-adopt after a revert, revert the revert."

## Revert drill
A bad PR is undone by squash-reverting its merge commit on `dev`. Practise on a throwaway branch once per kind of change: revert it, run the build, and confirm the site matches the version before the PR. Features sit behind `PUBLIC_FEATURE_*` switches, so a merge alone does not change the live site.

## Run the scorecard function on your computer
`.dev.vars.example` lists the settings the function reads. Copy it to `.dev.vars` and use dummy values only. Never put the real Gmail refresh token or real lead data in a local file: this folder may sync to a cloud drive.
Do not commit a `wrangler.toml` or `wrangler.jsonc` in the project root: a root config can take over the Cloudflare project's settings on the next build. The exact local command has not been verified yet; record it in `docs/lessons.md` once proven.
Preview deployments send real emails to whatever `NOTIFY_TO` is set to for Preview. Confirm that address before any test submission, and use an agreed test marker as the company name.
