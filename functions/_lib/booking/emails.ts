// The two plain-text emails sent after a booking is confirmed. Plain text on purpose: the owner's mailbox scan reads lead emails.
// DRAFT FORMATS for the owner's approval (docs/integrations/booking.md shows them as text). Do not add attachments or HTML.
// Brand voice: plain, short sentences, no em dashes, no exclamation marks.
import { BOOKING_QUESTIONS } from '../../../src/data/bookingQuestions.ts';
import { BOOKING_COPY } from '../../../src/data/bookingCopy.ts';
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
    'Their answers:',
    ...BOOKING_QUESTIONS.map((q) => `- ${q.label.replace(/^PLACEHOLDER: /, '')} ${i.answers[q.id] || '(no answer)'}`),
    '',
    `Booking reference: ${i.id} (D1 table bookings)`,
    'Reply to this email to write to them directly.',
  ];
  return { subject: `${label(i.testLabel)}New booking: ${i.name}, ${whenText(i.startMs, i.endMs)}`, text: lines.join('\n') };
}

export const eventSummary = (i: EmailInput): string => `${label(i.testLabel)}Promotional free call: ${i.name}`;

export function eventDescription(i: EmailInput): string {
  return [
    'Promotional free call booked on heartcadence.com',
    '',
    `Name: ${i.name}`,
    `Company: ${i.company || '(not given)'}`,
    `Email: ${i.email}`,
    '',
    ...BOOKING_QUESTIONS.map((q) => `${q.label.replace(/^PLACEHOLDER: /, '')} ${i.answers[q.id] || '(no answer)'}`),
    '',
    `Reference: ${i.id}`,
  ].join('\n');
}
