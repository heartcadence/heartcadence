// The announcement banner (switch: PUBLIC_FEATURE_ANNOUNCEMENT). It shows on pages that ask for it: the home page today.
// Changing the banner is a content change: edit the entry below, or set it to null for no banner.
// The voice rules in docs/content-rules.md apply: no exclamation marks, no em dashes, no hype words.

export interface Announcement {
  message: string; // one or two short sentences, plain text
  linkLabel: string; // the link text: says where it goes
  href: string; // a page on this site, for example /lp/certificate-readiness/
  endDate?: string; // optional, YYYY-MM-DD: the last day it shows (Eastern time). Read when the site is built.
}

export const ANNOUNCEMENT: Announcement | null = {
  message: 'Public website certificates drop to a 100-day limit in March 2027, and 47 days by 2029.',
  linkLabel: 'See where yours stand',
  href: '/lp/certificate-readiness/',
};
