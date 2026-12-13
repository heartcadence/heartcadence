// The two plain-text emails sent after a booking is confirmed. Plain text on purpose: the owner's mailbox scan reads lead emails.
// DRAFT FORMATS for the owner's approval (docs/integrations/booking.md shows them as text). Do not add attachments or HTML.
// Brand voice: plain, short sentences, no em dashes, no exclamation marks.
import { BOOKING_QUESTIONS } from '../../../src/data/bookingQuestions.ts';
import { BOOKING_COPY } from '../../../src/data/bookingCopy.ts';
import { BOOKING_SOURCES } from '../../../src/data/bookingSources.ts';
import type { Tags } from '../../../src/data/bookingTags.ts';
import { BOOKING } from './config.ts';

// One formatter per zone and style, created once (the free plan allows 10 ms of CPU).
const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING.timeZone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING.timeZone, hour: 'numeric', minute: '2-digit', hour12: true });

const clock = (ms: number) => timeFmt.format(ms).replace(/\s?([ap])\.?m\.?/i, (_m, x: string) => ` ${x.toLowerCase()}.m.`);

export function whenText(startMs: number, endMs: number): string {
  return `${dateFmt.format(startMs)}, ${clock(startMs)} to ${clock(endMs)} Eastern Time`;
}

export interface EmailInput {
  id: string;
  name: string;
  email: string;
  company: string;
  answers: Record<string, string>;
  /** A listed landing-page label, or empty. */
  from: string;
  /** Campaign tags that passed the rule, possibly none. For the owner only. */
  utm: Tags;
  startMs: number;
  endMs: number;
  meetUrl: string | null;
  testLabel: string;
}

const label = (t: string) => (t ? `${t} ` : '');

export function confirmationEmail(i: EmailInput): { subject: string; text: string } {
  const lines = [
    `Hello ${i.name},`,
    '',
    'Your promotional free call with Heart Cadence Inc. is booked.',
    '',
    `When: ${whenText(i.startMs, i.endMs)}`,
    i.meetUrl ? `Video link: ${i.meetUrl}` : 'How: we will send the call details before the call.',
    '',
    'What to expect',
    ...BOOKING_COPY.expect.map((x) => `- ${x}`),
    '',
    'Good to have ready',
    ...BOOKING_COPY.prepare.map((x) => `- ${x}`),
    '',
    'If you need to change the time or cancel, reply to this email or write to info@heartcadence.com.',
    `Your booking reference is ${i.id}.`,
    '',
    'Heart Cadence Inc.',
    'Brantford, Ontario',
  ];
  return { subject: `${label(i.testLabel)}Your call with Heart Cadence Inc.: ${whenText(i.startMs, i.endMs)}`, text: lines.join('\n') };
}

export function ownerNoticeEmail(i: EmailInput): { subject: string; text: string } {
  const lines = [
    `New booking: ${i.name}${i.company ? `, ${i.company}` : ''}`,
    '',
    `Name: ${i.name}`,
    `Company: ${i.company || '(not given)'}`,
    `Email: ${i.email}`,
    `When: ${whenText(i.startMs, i.endMs)}`,
    `Video link: ${i.meetUrl ?? '(none)'}`,
    '',
    `Came from: ${cameFrom(i)}`,
    ...(hasTags(i) ? [`Campaign tags: ${Object.entries(i.utm).map(([k, v]) => `${k}=${v}`).join('; ')}`] : []),
    '',
    'Their answers:',
    ...answerLines(i, '- '),
    '',
    `Booking reference: ${i.id} (D1 table bookings)`,
    'Reply to this email to write to them directly.',
  ];
  return { subject: `${label(i.testLabel)}New booking: ${i.name}, ${whenText(i.startMs, i.endMs)}`, text: lines.join('\n') };
}

// The landing page, from the listed labels only. A tagged visitor skips the questions, so say so instead of "(no answer)".
const hasTags = (i: EmailInput): boolean => Object.keys(i.utm).length > 0;
const cameFrom = (i: EmailInput): string => (i.from ? `${BOOKING_SOURCES[i.from]?.description ?? i.from} (?from=${i.from})` : hasTags(i) ? 'a campaign link' : 'the booking page directly');
const answerLines = (i: EmailInput, bullet: string): string[] =>
  BOOKING_QUESTIONS.map((q) => `${bullet}${q.label} ${i.answers[q.id] || (i.from ? '(not asked: came from a landing page)' : hasTags(i) ? '(not asked: came from a campaign link)' : '(no answer)')}`);

export const eventSummary = (i: EmailInput): string => `${label(i.testLabel)}Promotional free call: ${i.name}`;

export function eventDescription(i: EmailInput): string {
  return [
    'Promotional free call booked on heartcadence.com',
    '',
    `Name: ${i.name}`,
    `Company: ${i.company || '(not given)'}`,
    `Email: ${i.email}`,
    '',
    // The visitor sees this event too: a topic line for tagged visitors, never where they came from or a tag value.
    ...(i.from ? [`Topic: ${BOOKING_SOURCES[i.from]?.topic ?? ''}`] : hasTags(i) ? [`Topic: ${BOOKING_COPY.taggedTopic}`] : answerLines(i, '')),
    '',
    `Reference: ${i.id}`,
  ].join('\n');
}
