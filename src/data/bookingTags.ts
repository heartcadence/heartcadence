// Campaign tags (the five standard utm_ fields) that travel with a booking: from the address of a landing or booking page
// to the booking record and the owner's email. Used by the page and by the server, so both apply the same rule.
// Values are untrusted: anything that is not a short plain label is dropped. No click ids, nothing that looks like an
// email address or a phone number, nothing stored in the browser.
import { isBookingPage } from '../lib/bookingLink.ts';

export const TAG_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export type Tags = Partial<Record<(typeof TAG_FIELDS)[number], string>>;

// The same characters and length as the analytics campaign fields (src/lib/attribution.ts), so both keep the same tags.
const TAG_VALUE = /^[A-Za-z0-9 _.,:+~-]{1,100}$/;
// A value that is nothing but digits and phone punctuation, with ten or more digits, is treated as a phone number.
// A label that merely contains a long number (a date and time stamp, for example) passes.
const PHONE_CHARS = /^[\d +.-]+$/;
const isPhoneNumber = (text: string): boolean => PHONE_CHARS.test(text) && text.replace(/\D/g, '').length >= 10;

/** The listed fields whose values pass the rule. Everything else is ignored. */
export function readTags(source: unknown): Tags {
  const out: Tags = {};
  if (!source || typeof source !== 'object') return out;
  for (const field of TAG_FIELDS) {
    const value = Object.prototype.hasOwnProperty.call(source, field) ? (source as Record<string, unknown>)[field] : undefined;
    const text = typeof value === 'string' ? value.trim() : '';
    if (text && TAG_VALUE.test(text) && !isPhoneNumber(text)) out[field] = text;
  }
  return out;
}

export function tagsFromSearch(search: string): Tags {
  // The first value of a repeated field, as the analytics code reads it (src/lib/attribution.ts).
  const params = new URLSearchParams(search);
  return readTags(Object.fromEntries(TAG_FIELDS.map((field) => [field, params.get(field)])));
}

/** A link to the booking page with the tags added. Any other link comes back unchanged, and a value already in the link wins. */
export function addTags(href: string, tags: Tags): string {
  if (!isBookingPage(href) || Object.keys(tags).length === 0) return href;
  const url = new URL(href, 'https://placeholder.invalid');
  for (const [field, value] of Object.entries(tags)) if (!url.searchParams.has(field)) url.searchParams.set(field, value);
  return `${url.pathname}${url.search}${url.hash}`;
}
