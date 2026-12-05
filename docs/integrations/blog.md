# Integration: blog

English-only blog. Posts are plain Markdown files in git. The blog exists only while the build setting `PUBLIC_FEATURE_BLOG` is exactly `true`. Read `docs/integrations/content-collections.md` for the post fields.

## What it adds
| Path | What |
| --- | --- |
| `src/pages/blog/[...slug].astro` | One route for `/blog/` and `/blog/<post>/`. With the switch off it returns no pages. |
| `src/components/blog/` | Index page, post page, and the Article data for search engines (JSON-LD). |
| `src/lib/blog.ts` | Reads published posts (never drafts), reading time, date format. |
| `src/lib/blog-dates.mjs` | Real `lastmod` dates for the sitemap, taken from each post's `updatedDate` or `publishedDate`. |
| `src/content/blog/sample-draft-post.md` | A placeholder draft that tests the pipeline. It is never published. Delete it when real posts exist. |

Small labelled blocks (`BEGIN blog` ... `END blog`) in shared files: `src/layouts/Base.astro` (a `canonicalUrl` option for a post first published elsewhere), `astro.config.mjs` (sitemap `lastmod` for blog URLs), `src/styles/theme.css` (keeps Tailwind from reading blog files).

## Menu link
There is no Blog link in the menu yet. The header has no room for a sixth item at 1024 px wide (it wraps to two lines). The owner decides where the link goes (for example the footer or the Resources page). Until then the blog is reached by its address.

## Write and publish a post
1. Add `src/content/blog/<name>.md` (small letters and hyphens). Copy the header from the sample post.
2. Write the body. Start headings at level 2.
3. Set `draft: false` and open a pull request. The owner approves the wording first.

A missing or wrong field fails the build and names the file.

## What a published post gets
Title, description, canonical link (its own address, or `canonicalUrl` if set), `og:type article` with published and modified times, a preview image if `ogImage` is set (otherwise the logo), Article data for search engines, reading time, newer and older links, and a sitemap entry with a real `lastmod`. Drafts get none of this because no page is built for them. `npm run dev` shows drafts, labelled, so an editor can preview, provided `PUBLIC_FEATURE_BLOG=true` is set in the local `.env` file.

Not built yet: tag pages, RSS, search, comments. Tags are shown as plain labels.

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
