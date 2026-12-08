# Content rules: blog posts and ad landing pages

One set of rules for everyone who writes or changes a post or an ad page: people, and AI assistants (Claude) on any machine. Read this first. Details live in `docs/integrations/content-collections.md` (fields), `blog.md`, `landing.md` and `content-seo-checklist.md`. Steps for people editing in a browser: `docs/editing-content.md`.

**For AI assistants:** the repository keeps no auto-loaded instruction file (it is public, so such a file would be a risk). Each person adds one line to their own local instructions: "Before any blog or landing page work in heartcadence, read docs/content-rules.md and follow it exactly." If you are an assistant and were not told this, read this file now.

**What enforces this.** The line above is advice. The enforcement is the "Content checks" workflow plus a human review. Both are only advice until the owner adds a GitHub ruleset on `dev` and `main` that requires a pull request and the passing checks "Content checks (voice, SEO, landing rules)" and "Build and verify" (free on a public repository; renaming a job later breaks a required check). Without it, anyone with write access can commit straight to a branch, and a red check can still be merged. Treat changes to this file like code: they get the same review.

## How content changes ship
1. Work on a branch named `feat/...` or `chore/...`, started from the latest `dev`. Never commit to `dev` or `main`. Never merge your own pull request.
2. Start from a template: `docs/templates/blog-post.md` or `docs/templates/landing-page.md`. Replace every `Placeholder`.
3. A post starts with `draft: true`. Change it to `false` only after the owner has approved the wording. A landing page has no draft switch: **a landing file is a page the moment it is merged** (still hidden from search, and still behind the `PUBLIC_FEATURE_LANDING` switch). Get approval first.
4. Run the checks (below), then open a pull request into `dev`: `gh pr create --base dev --body-file .github/PULL_REQUEST_TEMPLATE/content.md` after filling the checklist in a copy of that file (or choose `dev` as the base in GitHub and add `?template=content.md` to the address). Fill in the checklist.
5. The maintainer reviews and merges. A push that changes the site is a Cloudflare build (500 a month on the free plan): make all edits first, then push once.
6. **Remove or retire:** to take a post off the site set `draft: true` (the page disappears, the file stays). To delete the file is the same for visitors and loses the history of the text, so prefer draft. Either way the old address becomes a 404; if the page had links or traffic, ask the maintainer for a redirect. `[CONFIRM]` redirects are not set up in this repository yet.

## Voice (every word, every field)
Plain language, short sentences, grown-up and calm. No em dashes. No exclamation marks. Never "unlock", "seamless", "leverage" or "empower". No jargon without a plain explanation. No promises of winning, no suggestion of government connections. The call is a "promotional free call". No prices, fees, success-fee or commission wording without the owner's approval. English only.

## Claims and sources
- No invented facts, figures, quotes, testimonials, client names, awards or case studies. A placeholder is marked `Placeholder` and must not ship.
- A figure or rule comes with its source, linked beside the claim, and a Sources list at the end. Link outside sources, not only our own pages.
- Time-sensitive posts say so ("reflects what was published at the date above") and change `updatedDate` only when the content really changed.
- If you cannot check a fact, say so in the pull request and leave it out.

## Search and answer-engine (SEO and GEO) metadata
The page's metadata is built from the front matter. Each field has a job:
| Field | Rule | What it drives |
| --- | --- | --- |
| `title` | 10 to 70 characters, the question or promise in plain words | The page heading, the browser title and the search result title |
| `description` | 50 to 160 characters, says what the post answers | The search result snippet and the preview text |
| `publishedDate`, `updatedDate` | Real dates; update only on real change | Article data, "modified" time and the sitemap `lastmod` |
| `author`, `authorUrl` | The company, or a named person with a profile link | Who wrote it, in Article data (a trust signal for search and AI tools) |
| `tags` | 1 to 5, small letters with hyphens | Related-post links and keywords |
| `ogImage` | A file in `public/` with a real description | The social preview picture. The logo is used if empty |
| `canonicalUrl` | Only when first published elsewhere | The canonical link |
Posts also get Article and breadcrumb data and a sitemap entry automatically. In the body:
- Put the answer in the first paragraph. Open each section with a sentence that still makes sense alone.
- Write level 2 headings as the question a reader would ask, and answer straight after. Never use a level 1 heading.
- Use short paragraphs, and bullets, steps or a real table for lists and comparisons.
- Link the matching service page and the booking page, link related posts, and link outside sources. Use link text that says where it goes (never "click here").
- Add a questions-and-answers section only when the answers are real, and add FAQ markup only if those questions are visible.
- No padding. Cover the question fully, then stop.

## Ad landing pages
One page, one promise, one action.
- **One goal.** The headline (`title`) repeats the promise of the ad. One button (`ctaLabel`, `ctaHref`), shown twice. Default destination is the booking page. Keep `variant: focused` (no menu to compete with the button).
- **Short and plain.** About 350 words or fewer across at most a few sections. Say what the visitor gets, what happens on the call, and what to prepare. Section text is plain text: no links, formatting or HTML.
- **Hidden from search** (`noindex: true`, the default), and left out of the sitemap. `noindex: false` opens a page to search and lists it in the sitemap: only on purpose, with the owner's agreement.
- **Pictures** live in `public/`, with a real description. No pictures from other sites.
- **Accessible:** contrast and button size come from the site; you supply image descriptions and clear button text.

### Hooks for the ads (what is automatic and what you must do)
| | Who | What |
| --- | --- | --- |
| Page script reads the standard campaign fields in the address (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`) and the kind of ad click id (`gclid`, `fbclid` and similar; the value is not kept) | Automatic | Sent with the `cta_clicked` event together with the page's `campaign` and `variant` |
| Nothing is read or sent unless the visitor has agreed to analytics | Automatic | The consent rules are in `docs/integrations/analytics-consent.md` |
| The analytics page view records the address, including the `utm_` fields | Automatic, once analytics is on | Reports can group visits by campaign |
| Set `campaign` | Author | Small letters and hyphens, the ad group's name. Use the same text as `utm_campaign` in the ad link so reports line up (a convention, not enforced) |
| Build the ad's final address | Ad manager | `https://heartcadence.com/lp/<file-name>/?utm_source=...&utm_medium=...&utm_campaign=...`. Open it and click the button on a preview before spending |
| **Ad-platform conversions (Google Ads, Meta)** | **Not wired** | No advertising tag is part of the code. Today only PostHog receives `cta_clicked`, and only after consent with analytics switched on. Google Tag Manager loads after consent, so the owner can add a conversion tag inside the Tag Manager container, but each new tag needs its hosts added to the policy, the privacy wording approved, and a check that it stays blocked without consent (`docs/integrations/analytics-consent.md`). Do not promise an ad manager that conversions flow to the ad platform until that is done |
| The booking confirmation event (`booking_confirmed`) | Automatic, after the server confirms | Part of the booking feature, not of this page |
Before any ad runs: analytics is switched on in Production, the owner has approved the analytics wording and the privacy page says what ad tracking collects, and one preview test showed the click event arriving (`[CONFIRM]` not yet tested live).

## Run the checks
```
npm ci
node scripts/check-content-source.mjs
PUBLIC_FEATURE_BLOG=true PUBLIC_FEATURE_LANDING=true npm run build
node scripts/check-content.mjs
```
The first reads the files, drafts included, and fails on voice, placeholders, file names and structure; it warns on wording that needs a person's eye (prices, guarantees, thin posts, an indexable ad page). The last two check the built pages (one h1, canonical, title and description, headings, image text, link text, structured data, sitemap). The same checks run in GitHub on every pull request ("Content checks"). A warning is not a failure: read it, and say in the pull request why you left it.
The rules themselves (banned words, length limits, link lists) are written once in `scripts/content-rules.mjs`, and both checks read it. The first check also fails if this document, the checklist, the pull request template or the two content schemas say something different from that file. To change a rule, change that file first, then fix the sentence the check points to.
On Windows, use the Node version in `.nvmrc` (`node -v`). Set the switches with `$env:PUBLIC_FEATURE_BLOG='true'` in PowerShell.

## Never
Commit secrets or private notes (the repository is public, drafts included). Add French. Add a new tool, script or tracking tag in a content change. Change a schema in a content pull request. Edit `src/layouts`, the header, the privacy page or `astro.config.mjs` for content.
