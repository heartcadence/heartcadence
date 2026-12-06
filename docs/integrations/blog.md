# Integration: blog

English-only blog. Posts are plain Markdown files in git. The blog exists only while the build setting `PUBLIC_FEATURE_BLOG` is exactly `true`. Read `docs/integrations/content-collections.md` for the post fields.

## What it adds
| Path | What |
| --- | --- |
| `src/pages/blog/[...slug].astro` | One route for `/blog/` and `/blog/<post>/`. With the switch off it returns no pages. |
| `src/components/blog/` | Index page, post page, and the Article data for search engines (JSON-LD). |
| `src/lib/blog.ts` | Reads published posts (never drafts), reading time, date format. |
| `src/lib/blog-dates.mjs` | Real `lastmod` dates for the sitemap, taken from each post's `updatedDate` or `publishedDate`. |
| `src/content/blog/*.md` | The posts. Fourteen are the company's LinkedIn articles (a fifteenth is held back as a draft) (see below). |
| `src/content/blog/sample-draft-post.md` | A placeholder draft that tests the pipeline. It is never published. Keep it as a template for the build checks; it is never published. |

Small labelled blocks (`BEGIN blog` ... `END blog`) in shared files: `src/layouts/Base.astro` (a `canonicalUrl` option for a post first published elsewhere), `astro.config.mjs` (sitemap `lastmod` for blog URLs), `src/components/Footer.astro` (the Blog link), `src/styles/theme.css` (keeps Tailwind from reading blog files).

## Menu link
The Blog link is in the footer, shown only while the switch is on. It is not in the main menu: the header has no room for a sixth item at 1024 px wide (it wraps to two lines). The owner will pick a more prominent place later.

## Write and publish a post
1. Add `src/content/blog/<name>.md` (small letters and hyphens). Copy the header from the sample post.
2. Write the body. Start headings at level 2.
3. Set `draft: false` and open a pull request. The owner approves the wording first.

A missing or wrong field fails the build and names the file.

## What a published post gets
Title, description, canonical link (its own address, or `canonicalUrl` if set), `og:type article` with published and modified times, a preview image if `ogImage` is set (otherwise the logo), Article data for search engines, reading time, newer and older links, and a sitemap entry with a real `lastmod`. Drafts get none of this because no page is built for them. `npm run dev` shows drafts, labelled, so an editor can preview, provided `PUBLIC_FEATURE_BLOG=true` is set in the local `.env` file.

Not built yet: tag pages, RSS, search, comments. Tags are shown as plain labels.

## The LinkedIn articles
Fifteen posts were adapted from the company's LinkedIn page posts of November 2 to December 4, 2026 . Each keeps the LinkedIn publish date as `publishedDate`. Changes from the LinkedIn text: hashtags and "tell us in the comments" prompts removed, a short answer first, question headings, internal links to the service pages and the booking page, a Sources section with the original links, and a closing line on time-sensitive items. No facts were added. Figures and rules in the news posts (Budget 2026, Procurement Ombud, Infrastructure Ontario, standing offers, Digital Transformation Canada) are as written in the drafts and were not re-verified. The post `where-your-business-stores-its-data` was rewritten before publishing: its original source page no longer exists, so it now follows the wording of the Guideline on Service and Digital (section 4.4), whose requirement text says facilities in Canada must be identified and evaluated as a principal delivery option for sensitive data. The website wording is softer than the original LinkedIn post, which said such data must be stored in Canada. `[CONFIRM]` compare with the text actually posted on LinkedIn, and check the Remembrance Day posts (two on November 11) for their real dates.

## SEO and answer-engine (GEO) practice used
The Cloudflare notebook has no SEO or GEO guidance, so this follows widely used practice. Each post has: a title and description within search limits; an answer-first opening paragraph; headings that read as questions; short paragraphs and lists; visible sources with descriptive link text; a canonical link; `og:type article` with dates; Article and BreadcrumbList data (author is the company); keywords from tags; word count; related articles by shared tag (internal links); a real `lastmod` in the sitemap; and `robots.txt` already allows all crawlers.
Not done: FAQ markup (Google shows FAQ results only for some sites, and questions would need to be invented), a blog entry in `public/llms.txt` (optional; Google ignores that file, and it is a static page that cannot follow the switch), per-post preview images (the logo is used), RSS, tag pages.

## Data flow, cost and privacy
Build time only. Nothing new runs in the visitor's browser, nothing new is sent anywhere, and no cookies are added. No new package. Pages are static files on Cloudflare Pages, so there is no Function or database use. If the analytics feature is on, it sees blog pages like any other page.

## Turn it on
The owner sets `PUBLIC_FEATURE_BLOG` to `true` in Cloudflare (Settings, Variables) for Preview, checks a preview build, then sets it for Production and rebuilds. Only the exact text `true` turns it on.

Do this only after the first real post is published. With no published post, `/blog/` shows "No articles yet" and is marked `noindex`, but is still listed in the sitemap.

`[CONFIRM]` Cloudflare dashboard facts are unverified: the Pages project could not be viewed while this was built.

## How to unwind
1. **Switch the flag off** (remove `PUBLIC_FEATURE_BLOG` or set it to anything but `true`) and rebuild. The blog pages and the sitemap entries disappear, and every other page is byte for byte the same. Posts stay in git.
2. To remove the code, squash-revert this pull request's merge on `dev`.

What survives a revert: the content collections (a separate pull request) and any post files added later. Posts become pages again only when this feature is back and the switch is on.

To re-adopt after a revert, revert the revert. The Production flag stays off until the owner flips it.

## Checking a post
Run `PUBLIC_FEATURE_BLOG=true npm run build`, then `node scripts/check-content.mjs`. It checks headings, canonical, Article and breadcrumb data, links, dates, sitemap and brand voice, and warns when a post has no outside source link. The full list is in `docs/integrations/content-seo-checklist.md`. Set `authorUrl` in front matter to link a named author to a profile; posts by the company use the organization as author.

Copy-and-fill templates for new posts and pages are in `docs/templates/` (use them instead of copying an existing file).
