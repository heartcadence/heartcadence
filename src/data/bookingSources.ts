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
}

export const BOOKING_SOURCES: Record<string, BookingSource> = {
  'post-quantum': { description: 'Post-quantum encryption landing page', topic: 'Getting ready for post-quantum encryption' },
  'cx': { description: 'Customer experience leads page (sounding board)', topic: 'Customer experience tools: a talk-it-through call' },
  'it-pqc': { description: 'IT leads page (post-quantum risk and mitigation)', topic: 'Post-quantum encryption: where to start' },
};

export const SOURCE_LABEL_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The label if it is a listed one, otherwise an empty string. */
export function knownSource(value: unknown): string {
  if (typeof value !== 'string' || value.length > 40 || !SOURCE_LABEL_PATTERN.test(value)) return '';
  return Object.prototype.hasOwnProperty.call(BOOKING_SOURCES, value) ? value : '';
}
