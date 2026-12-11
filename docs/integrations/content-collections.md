# Content collections

Shared plumbing for written content (blog posts, ad landing pages). A "collection" is a folder of plain Markdown files that Astro checks against a schema (a list of required fields and their limits) when the site is built. No page uses them yet: the blog and landing features add the pages. With no content files, the built site is identical to the one before.

## Where things are
| Path | What |
| --- | --- |
| `src/content.config.ts` | Astro reads this to find the collections. It holds no schemas. |
| `src/content-types/index.ts` | The list of content types. One line each. |
| `src/content-types/blog.ts`, `landing.ts` | One file per type: its schema and the folder it reads. |
| `src/content-types/helpers.ts` | Small shared pieces (optional fields, image with description, tags). |
| `src/content/blog/`, `src/content/landing/` | The content files. Plain Markdown, edited in GitHub or locally. |

## Add or remove a content type
1. Add `src/content-types/<name>.ts` that exports a collection called `<name>`.
2. Add one line to `src/content-types/index.ts`: `export { <name> } from './<name>';`.
3. To remove it, delete that line and the file. Features never edit each other's schema.

## Blog post fields (`src/content/blog/*.md`)
| Field | Rule |
| --- | --- |
| `title` | Required, 10 to 70 characters |
| `description` | Required, 50 to 160 characters (search results cut near 160) |
| `publishedDate` | Required, written `2026-12-05` |
| `updatedDate` | Optional, not earlier than `publishedDate` |
| `author` | Required, 2 to 80 characters |
| `tags` | Required, 1 to 5 tags, each in small letters with hyphens (`certificate-keys`) |
| `ogImage` | Optional. `src` is a path on this site that starts with `/`, and `alt` (5 to 200 characters) is required with it |
| `canonicalUrl` | Optional https link, only for a post first published elsewhere |
| `draft` | Required, `true` or `false`. `true` keeps the post off the live site. A missing line fails the build, so a post is never hidden or published by accident |

## Landing page fields (`src/content/landing/*.md`)
The file name is the page address.
| Field | Rule |
| --- | --- |
| `title`, `description` | Required, same limits as a blog post |
| `campaign` | Required, small letters with hyphens. Groups visits in reports |
| `variant` | `focused` (default, simplified layout for ads) or `standard` |
| `ctaLabel` | Required, 2 to 40 characters |
| `ctaHref` | Path on this site or https link. Defaults to `/book-a-call/` |
| `noindex` | Defaults to `true`: the page stays out of search results and the sitemap. `false` opens it to search and lists it in the sitemap (owner's agreement) |
| `heroImage` | Optional `{ src, alt }`, same rules as `ogImage` |
| `sections` | Required, 1 to 8 entries of `heading` and `body` (blank line between paragraphs) |
| `eyebrow`, `ctaNote` | Optional short lines: above the heading, and beside the first button (for example "30 minutes") |
| `keyFigure` | Optional `{ label, figure, text, footnote }`: one figure in a panel beside the heading |
| `timeline` | Optional `{ heading, steps, barMax, source }`. Each step is `{ date, figure, value, text }`; it shows "In force" once its date has passed when the site is built, "Coming" before. With `barMax`, each step gets a bar as long as `value` compared with `barMax` |
| `checklist` | Optional `{ heading, items }`: 1 to 8 numbered lines shown beside the sections |
| `closing` | Optional `{ heading, body, note }`: the closing panel with the second button |
All landing text is plain text: no links or Markdown. The 350-word limit counts these fields too.

## What happens when a file is wrong
The build fails and names the file and the field (for example `blog → my-post: author Required`). Nothing is published. Fix the file and build again.

## Notes for editors and developers
- Dates are read as midnight UTC. Show them with `timeZone: 'UTC'` or the day can shift.
- Only `.md` files are read. MDX is not installed (it would add a package). Add it only if a post needs components.
- Tailwind reads source files for class names. `src/content/` is excluded in `src/styles/theme.css` (a labelled block), so the words in posts cannot add CSS. Code and comments under `src/content-types/` are still read: avoid plain words that are also Tailwind classes there (for example "lowercase"), or the built output changes.
- Image paths point at files in `public/`. Pictures from another host are refused by the schema: they would need a Content-Security-Policy change.

## Data flow, cost and privacy
Build time only. Files in git are read by Astro during `npm run build`. Nothing runs in the visitor's browser, nothing is sent anywhere, and there is no extra Cloudflare usage or package.

## How to unwind
Revert this pull request. Nothing else depends on it until the blog or landing feature is merged. If either of those is merged, revert it first, because it reads these collections.

What survives a revert: nothing. Any content files added later by other features stay in their own pull requests.

To re-adopt after a revert, revert the revert.
