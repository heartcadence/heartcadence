// Where a booking started: a landing page links to /book-a-call/?from=<label>. Only labels listed here are used.
// Anything else in the address is ignored by the page and by the server, so raw address text never reaches the
// database, an email or the booking's own analytics event. (Page-view analytics records the visited address, as on every page.) A visitor who arrives with a listed label skips the "issue" question, because the
// landing page already says what the call is about.
// To add a landing page: add its label here (lowercase letters, digits and dashes) and link to /book-a-call/?from=<label>.

export interface BookingSource {
  /** Shown to the owner in the "New booking" email. Never shown to the visitor. */
  description: string;
  /** What the call is about, in place of the visitor's answer. Shown in the calendar event, which the visitor also sees. */
  topic: string;
  /** Changes to the booking page for visitors with this label. Leave it out to show the page as everyone else sees it. */
  page?: BookingPageView;
}

export interface BookingPageView {
  /** Replaces the line under the page heading. */
  intro: string;
  /** Leaves out the "If you sell to Government" tips. */
  hideGovernmentTips: boolean;
  /** On the last step, shows only what the visitor pays, without the normal price or the discount. */
  hideNormalPrice: boolean;
}

export const BOOKING_SOURCES: Record<string, BookingSource> = {
  'post-quantum': { description: 'Post-quantum encryption landing page', topic: 'Getting ready for post-quantum encryption' },
  'cx': {
    description: 'Customer experience leads page (sounding board)',
    topic: 'Customer experience tools: a talk-it-through call',
    // This page is about how a service runs, for public service teams too, so it leaves out the price line and the bidding tips.
    page: {
      intro: 'Tell us how your service runs today. We will tell you where we would look first. There is no obligation.',
      hideGovernmentTips: true,
      hideNormalPrice: true,
    },
  },
  'it-pqc': { description: 'IT leads page (post-quantum risk and mitigation)', topic: 'Post-quantum encryption: where to start' },
};

export const SOURCE_LABEL_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The label if it is a listed one, otherwise an empty string. */
export function knownSource(value: unknown): string {
  if (typeof value !== 'string' || value.length > 40 || !SOURCE_LABEL_PATTERN.test(value)) return '';
  return Object.prototype.hasOwnProperty.call(BOOKING_SOURCES, value) ? value : '';
}
