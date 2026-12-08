# Content checklist: search and AI answer tools

Used for every blog post and ad landing page. It is built from published sources on SEO, answer-engine optimization and accessibility. Two points of caution from those sources: Google says AI Overviews and AI Mode need no special markup, no `llms.txt` and no AI-only rewriting, so this is ordinary good search practice; and most published percentages for "AI citation" tactics come from vendors and one academic paper, so treat them as direction, not promises.

Run `node scripts/check-content.mjs` after `npm run build` (with `PUBLIC_FEATURE_BLOG=true` or `PUBLIC_FEATURE_LANDING=true` set so those pages are built). It checks the items marked **(checked)**. The rest are for the writer and reviewer.

## Blog posts

### Write
- Put the answer in the first paragraph. Open each section with a sentence that still makes sense on its own.
- Write headings as the question a reader would ask, and answer in a short paragraph straight after.
- Use bullets, numbered steps and real tables for lists and comparisons.
- Use specific, sourced facts. Never quote a figure you cannot source. Do not pad for length.
- Put a source link next to the claim it supports, and also list sources at the end. Link outside sources, not only our own pages. **(checked as a warning: at least one outside link; never add a source that does not support the post)**
- Link to the matching service page and the booking page. **(checked)** Link related posts to each other (related articles by shared tag are added automatically).
- Add 3 to 6 questions and answers at the end of a long article only when the answers are real and specific. Add FAQ markup only if those questions are visible on the page.
- Add a named expert quote or a first-party fact (years in business, a real project) when the owner can supply one. Do not invent them.
- Time-sensitive posts say so ("reflects what was published at the date above") and are reviewed every three to six months. Change `updatedDate` only when the content really changed.

### Built in (no action, but checked)
- Required fields, title 10 to 70 characters, description 50 to 160 characters, tags, author, dates. The build fails if one is missing.
- Article and breadcrumb data in the page (server-built, not by script) with headline, image, dates, author, publisher and logo. **(checked)** Set `authorUrl` for a named author so the author links to a profile.
- One canonical link, one h1, headings in order, unique title, image alt text, descriptive link text, a visible published date. **(checked)**
- Real `lastmod` in the sitemap, and no noindex page in the sitemap. **(checked)**
- Plain brand voice: no em dashes, exclamation marks or the banned words. **(checked)**

## Ad landing pages
- One page per ad group, with the headline matching the ad promise. One main call to action (the booking page by default), with nothing competing for attention. Keep the copy short.
- Pages are `noindex` by default. Those sources do not say whether ad pages should be indexed; keep them noindex unless the owner decides otherwise (`/lp/certificate-readiness/` is open to search by owner decision, December 7, 2026). The check reports any landing page open to search and fails if one is missing from the sitemap. Alternate versions of one page should use a canonical link to the preferred page, not noindex.
- WCAG 2.2 AA: contrast 4.5 to 1, buttons and links at least 24 px, visible focus that no banner covers, labelled form fields with text errors. **(partly checked: h1, headings, alt text, link text)**
- Tracking only after consent, nothing sent otherwise (see `docs/integrations/analytics-consent.md`). Disclose what is collected in the privacy page before switching on any ad tracking.

## Site-wide, owner or later
- `robots.txt` allows all crawlers today. Cloudflare can block AI bots by its own setting: the owner checks the Bot and AI crawler settings in the dashboard so the search crawlers that should cite the site are not blocked. `[CONFIRM]` unverified.
- `llms.txt` is optional and Google ignores it. It is not part of the blog or landing process.
- Measure after launch: a fixed list of 20 to 50 questions checked monthly in AI tools, Search Console and referral traffic.
- Not covered by the research sources, so not set by a rule here: social preview image sizes, Core Web Vitals targets, treatment of `gclid` and `fbclid` in canonical links.
