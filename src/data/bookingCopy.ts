// Words shown in the booking flow. Kept in one file so the owner can approve and change them without touching code.
// Brand voice: plain language, short sentences, Canadian spelling. No em dashes, no exclamation marks.
// Never "unlock", "seamless", "leverage" or "empower". The call is a "promotional free call".
//
// The price screen states the normal price ($300) with a 100% promotional discount: the owner's decision, 2026-12-07.
// There is no payment step. Until copyApproved is true the page shows a "draft" notice, and a Production build with the
// booking switch on fails (see assertBookingCopyReady), so unapproved wording cannot go live by accident.

export const BOOKING_COPY = {
  // Set to true when the owner has approved the wording below and the questions file. Until then the guard blocks Production.
  // Approved by the owner on 2026-12-07 after clicking through a mock-up of the whole flow.
  copyApproved: true,
  // The owner approved the privacy page wording (src/pages/privacy.astro), including the booking line, on 2026-12-06.
  privacyApproved: true,

  // The steps shown, in order. "About your call" is left out for a visitor from a listed landing page (bookingSources.ts).
  stepLabels: { details: 'About you', issue: 'About your call', time: 'Pick a time', confirm: 'Confirm' },

  intro: 'Choose a time that suits you. The call is a promotional free call, about 30 minutes, with a technology consultant.',

  questions: { heading: 'About your call', lead: 'One line helps us prepare, so the call is useful from the first minute.' },

  details: { heading: 'About you', lead: 'We use these to book the call and send you the details.' },

  // The last step before booking, where a payment step would sit. There is no payment: the visitor ticks the box and books.
  promo: {
    heading: 'Confirm your call',
    normalPrice: '$300 consult',
    promoLabel: '100% promotional discount',
    total: 'You pay: $0',
    body: 'This first consult is normally $300. During this promotion it is free, with no obligation to work with us.',
    // Used instead of the normal price, the discount and the body for a landing page with hideNormalPrice (bookingSources.ts).
    bodyNoPrice: 'This is a promotional free call, with no obligation to work with us.',
    acknowledge: 'I accept',
    acknowledgeError: 'Please click I accept to continue.',
  },

  time: {
    heading: 'Pick a time',
    lead: 'Times are shown in Eastern Time.',
    empty: 'There are no open times in the next two weeks. Email us and we will find a time.',
  },

  // Calendar event topic for a visitor who came with campaign tags and no listed landing label. The visitor sees the event.
  taggedTopic: 'A first conversation about your technology',
  expect: [
    'We ask about your business, your customers and your goals.',
    'We talk about the tools you use today and what is not working.',
    'We give you an honest view of whether we can help.',
    'You leave with clear next steps, whether or not we work together.',
  ],
  prepare: [
    'A short description of what your business does',
    'The main tools you use today, such as your phone system, help desk or internet provider',
    'Rough costs or contract end dates, if you know them',
  ],
  prepareGovernment: ['Any past Government bids, won or lost', 'Your Procurement Business Number, if you have one'],

  confirmed: {
    heading: 'Your call is booked',
    emailSent: 'We have emailed you the details. Google Calendar also sends you an invitation.',
    emailNotSent: 'Your call is booked, but we could not send the confirmation email. Please save these details.',
  },

  errors: {
    unavailable: 'Online booking is not working right now. Please email us at info@heartcadence.com and we will find a time.',
    slotTaken: 'Someone else just took that time. Please pick another.',
    tooMany: 'There have been too many attempts. Please try again later, or email us at info@heartcadence.com.',
    check: 'Please check the highlighted fields.',
    robot: 'We could not confirm you are a person. Please try again.',
    busy: 'We are still finishing your booking. Please wait a few seconds and press Book again.',
  },
} as const;

// Fails a Production build that has the booking switch on while placeholder wording remains.
// Cloudflare sets CF_PAGES_BRANCH during its build; the production branch is main. Preview builds are not blocked,
// so the owner can test the flow with placeholders before the wording is final.
export function assertBookingCopyReady(
  switchOn: boolean,
  questionsFinal: boolean,
  branch: string | undefined,
  privacyFinal: boolean = BOOKING_COPY.privacyApproved,
  copyFinal: boolean = BOOKING_COPY.copyApproved,
): void {
  if (!switchOn || branch !== 'main') return;
  if (copyFinal && questionsFinal && privacyFinal) return;
  throw new Error(
    'booking: PUBLIC_FEATURE_BOOKING is on for the main branch, but the booking wording, questions or privacy paragraph are still unapproved. ' +
      'Get the owner\'s approved text into src/data/bookingCopy.ts, src/data/bookingQuestions.ts and src/pages/privacy.astro first (see docs/integrations/booking.md).',
  );
}
