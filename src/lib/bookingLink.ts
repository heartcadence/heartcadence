// Where a "Book a call" button goes. Pure functions with no imports, so tests can run them without Astro.
//
// Switch off or unset: the Google Calendar schedule, in a new tab (the behaviour before online booking existed).
// Switch on (PUBLIC_FEATURE_BOOKING exactly "true" when the site is built): the on-site booking page, same tab.
// To roll back, unset the switch and redeploy: every button is a working Google link again.

export const BOOKING_PAGE = '/book-a-call/';

export interface BookingLink { href: string; target?: '_blank'; rel?: 'noopener' }

/** The attributes for a "Book a call" link. Spread on an anchor: <a {...BOOKING_LINK}>. */
export function bookingLinkFor(switchOn: boolean, googleUrl: string): BookingLink {
  return switchOn ? { href: BOOKING_PAGE } : { href: googleUrl, target: '_blank', rel: 'noopener' };
}

/** True for the booking page itself, with or without a query such as ?from=post-quantum. */
export function isBookingPage(href: string): boolean {
  return href === BOOKING_PAGE.slice(0, -1) || href.startsWith(BOOKING_PAGE) || /^\/book-a-call(?=[?#])/.test(href);
}

/**
 * A landing page's button address. Pages are written with the booking page address (so the ?from= label is kept);
 * with the switch off that address becomes the Google link, so nobody lands on a half-set-up page. Anything else is untouched.
 */
export function resolveCtaHref(ctaHref: string, switchOn: boolean, googleUrl: string): string {
  return !switchOn && isBookingPage(ctaHref) ? googleUrl : ctaHref;
}
