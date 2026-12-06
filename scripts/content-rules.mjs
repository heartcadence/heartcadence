// The content rules in one place. Both content checks import this file, so a rule is written once:
//   scripts/check-content-source.mjs   reads the Markdown files (drafts included)
//   scripts/check-content.mjs          reads the built pages
// The people-readable version is docs/content-rules.md. check-content-source.mjs also compares that document,
// the checklist, the pull request template and the two content schemas with the numbers and words below, and
// fails if one of them disagrees. To change a rule: change it here, then fix the sentence the check names.
// Plain data and regular expressions only. No packages, no file access.

// ---- Voice -------------------------------------------------------------------------------------------------
// BANNED_WORDS is what people read in the documents. BANNED_STEMS is what the check matches, so that
// "leveraging" and "empowered" are caught too (the stem "leverag" is not the word "leverage").
export const BANNED_WORDS = ['unlock', 'seamless', 'leverage', 'empower'];
export const BANNED_STEMS = ['unlock', 'seamless', 'leverag', 'empower'];
export const BANNED_RE = new RegExp(`\\b(${BANNED_STEMS.map((s) => `${s}\\w*`).join('|')})\\b`, 'i');
export const EM_DASH = /—/;
// Built pages: any exclamation mark in the visible text.
export const EXCLAMATION_IN_TEXT = /!/;
// Markdown files: an exclamation mark, except the "![" that starts Markdown image syntax.
export const EXCLAMATION_IN_FILE = /!(?!\[)/;
export const PROMOTIONAL_CALL = 'promotional free call';

// ---- Search and page limits (the schemas in src/content-types use the same numbers; the drift check compares) -
export const LIMITS = {
  title: { min: 10, max: 70 },
  description: { min: 50, max: 160 },
  tags: { min: 1, max: 5 },
  landingWords: 350, // an ad page: about this many words of copy or fewer
  postWordsMin: 150, // a post with fewer words is flagged as thin
};

// ---- Links -------------------------------------------------------------------------------------------------
export const SERVICE_PATHS = ['services', 'government', 'how-we-work', 'book-a-call'];
const SERVICE_ALT = SERVICE_PATHS.join('|');
const OUTSIDE = '(?!(?:www\\.)?heartcadence\\.com)'; // an address that is not this site
// A link to a service or booking page: in built HTML, and in Markdown (either form).
export const SERVICE_LINK_HTML = new RegExp(`href="/(?:${SERVICE_ALT})\\b`);
export const SERVICE_LINK_SOURCE = new RegExp(`\\]\\(/(?:${SERVICE_ALT})\\b|href="/(?:${SERVICE_ALT})\\b`);
// A link to a source outside this site.
export const OUTSIDE_LINK_SOURCE = new RegExp(`\\]\\(https?://${OUTSIDE}|href="https?://${OUTSIDE}`);
export const outsideLinksInHtml = (html) => [...html.matchAll(new RegExp(`href="(https?://${OUTSIDE}[^"]+)"`, 'g'))];
// Link text that does not say where the link goes (lower case, trimmed).
export const GENERIC_LINK_TEXT = /^(click here|read more|learn more|here|more|link)$/;

// ---- Content files -----------------------------------------------------------------------------------------
export const FILE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;
export const PLACEHOLDER = /placeholder|\bTODO\b|\[CONFIRM|lorem ipsum/i;
// The booking button label should contain this (the full phrase is PROMOTIONAL_CALL).
export const PROMO_LABEL = /free call/i;

// Words that need a person to check them against docs/content-rules.md. [pattern, message]. Warnings only.
export const REVIEW = [
  [/\$\s?\d|\bCAD\s?\d|\b\d[\d,.]*\s?(?:dollars|CAD)\b/i, "a price or dollar amount: pricing wording needs the owner's approval (a figure quoted from a cited source is fine)"],
  [/\b(?:success fee|commission|contingency fee|percent of (?:the )?contract)\b/i, "success-fee or commission wording needs the owner's approval"],
  [/(?<!promotional )\bfree (?:consult\w*|call|session|assessment)\b/i, `describe the call as a "${PROMOTIONAL_CALL}"`],
  [/\b(?:guarantee[sd]?|guaranteed|risk-free|no risk)\b/i, 'a guarantee or no-risk promise: do not promise wins'],
  [/\b(?:we (?:will )?(?:help you )?win|you will win|win more bids|win rate)\b/i, 'a promise of winning bids: do not promise results'],
  [/\b(?:best|number one|#1|leading|top-rated|award-winning)\b/i, 'a superlative: needs a source or removal'],
  [/\b(?:government connections|inside connections|insider access|influence (?:the )?(?:buyer|decision))/i, 'never suggest government connections'],
  [/\b(?:testimonial|clients? (?:say|said)|our clients)\b/i, 'a testimonial or client claim: only with a real, approved source'],
];
