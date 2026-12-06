# Editing content in a browser (blog posts and ad landing pages)

For people who write the words and do not use a code editor. Read `docs/content-rules.md` first: it holds the rules, and the checks enforce most of them. Nothing extra is installed. You use GitHub's own editor.

Pages only appear on the live site when the owner has switched the blog or landing feature on. Until then your change is stored but builds no page.

## Pick one way
**A. github.dev (best for several changes).** Open the repository on GitHub, press the `.` key. A browser editor opens. **First make your own branch:** click the branch name at the bottom left, choose "Create new branch...", and name it `feat/short-name` (it starts from `dev`: pick `dev` first if another branch is shown). Never edit on `dev` or `main` directly: the commit would go straight to that branch. Now make all your edits. Then use the Source Control panel: type a message, commit once, and choose "Sync" or "Commit & Push". Then open the pull request (below).
**B. The single-file editor (best for one change).** On the repository page choose the branch `dev` in the branch list. Open the file, press the pencil, edit, then "Commit changes" and choose "Create a new branch for this commit and start a pull request". Name the branch `feat/short-name`.

**Every commit to a branch starts a site build, and the free plan has a limited number a month.** So make all your edits first and commit once. Do not save a small change at a time.

## Add a post or a landing page
1. Open `docs/templates/blog-post.md` (or `landing-page.md`) and copy it.
2. Create `src/content/blog/<name>.md` (or `src/content/landing/<name>.md`). The name is small letters with hyphens, and it becomes the web address. A landing page name cannot be changed later without breaking the address.
3. Paste and replace every `Placeholder`. Keep `draft: true` on a post until the owner approves the wording.

## Change a post or page
Open the file in `src/content/...` and edit it. Do not change the lines between the `---` marks unless you mean to. The dates are written `2026-12-05`. Change `updatedDate` only when the content really changed.

## Remove a post or page
Set `draft: true` on a post (it disappears from the site and the file stays). Deleting the file has the same effect for visitors. The old address then shows "not found", so tell the maintainer if the page had links to it. A landing page has no draft switch: deleting the file removes it.

## Open the pull request
Choose `dev` as the base branch (not `main`). Use the content checklist (add `?template=content.md` to the pull request address if it does not appear). GitHub then runs "Content checks". If it shows a red cross, open it, read the message (it names the file and the problem) and fix it by editing the file on your branch. A yellow or grey note is a warning: read it, and say in the pull request why you left it.
The maintainer reviews and merges. Do not merge your own pull request.

## Where to preview
A pull request gets a preview build from Cloudflare. Pages show there only if the preview environment has the blog or landing switch on (`[CONFIRM]` with the owner). To see a page on your own computer: `PUBLIC_FEATURE_BLOG=true npm run dev` (see `docs/content-rules.md`).

## Limits to know
- Everything saved is public in GitHub, drafts included. Never put private or client information in a file.
- A mistake that is already live: set the post to `draft: true` in a new pull request and tell the maintainer, or ask them to revert the change. Every change is recorded, so nothing is lost.
