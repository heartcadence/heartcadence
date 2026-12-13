// Checks what the browser sent. Nothing the browser says is trusted: the questions, limits and slot are re-checked here.
import { BOOKING_QUESTIONS } from '../../../src/data/bookingQuestions.ts';
import { knownSource } from '../../../src/data/bookingSources.ts';
import { readTags, type Tags } from '../../../src/data/bookingTags.ts';
import { BOOKING_COPY } from '../../../src/data/bookingCopy.ts';
import { clean, cleanText, EMAIL_PATTERN } from './http.ts';

export interface BookingInput {
  name: string;
  email: string;
  emailNorm: string;
  company: string;
  answers: Record<string, string>;
  slotMs: number;
  slotIso: string;
  /** A listed landing-page label (bookingSources.ts), or empty. Never raw text from the address. */
  from: string;
  /** Campaign tags that passed the rule in bookingTags.ts. */
  utm: Tags;
  /** Random per-booking key made by the page. Part of the booking id, so only the page that made it can find the booking again. */
  retryKey: string;
}

export type Validated = { ok: true; value: BookingInput } | { ok: false; fields: Record<string, string> };

const SLOT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/;
const RETRY_KEY_PATTERN = /^[A-Za-z0-9_-]{22,64}$/;

export function validateBody(body: Record<string, unknown>): Validated {
  const fields: Record<string, string> = {};

  const name = clean(body.name, 120);
  if (!name) fields.name = 'Enter your name.';

  const email = clean(body.email, 254);
  if (!EMAIL_PATTERN.test(email) || email.includes('..')) fields.email = 'Enter a valid email address.';

  const company = clean(body.company, 160);

  if (body.ackPromo !== true) fields.ackPromo = BOOKING_COPY.promo.acknowledgeError;

  // A tagged visitor (a listed landing label, or a campaign tag) is not asked the questions.
  // Anything that does not pass is ignored (not stored, not an error), and the questions stay required.
  const from = knownSource(body.from);
  const utm = readTags(body.utm);
  const tagged = Boolean(from) || Object.keys(utm).length > 0;

  const rawAnswers = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? (body.answers as Record<string, unknown>) : {};
  const answers: Record<string, string> = {};
  for (const q of BOOKING_QUESTIONS) {
    const value = q.type === 'textarea' ? cleanText(rawAnswers[q.id], q.maxLength) : clean(rawAnswers[q.id], q.maxLength);
    if (q.type === 'select' && value && !(q.options ?? []).includes(value)) {
      fields[`q_${q.id}`] = 'Choose one of the options.';
      continue;
    }
    if (q.required && !tagged && !value) fields[`q_${q.id}`] = 'This question needs an answer.';
    answers[q.id] = value;
  }

  const slotIso = typeof body.slot === 'string' ? body.slot : '';
  const slotMs = SLOT_PATTERN.test(slotIso) ? Date.parse(slotIso) : NaN;
  if (Number.isNaN(slotMs)) fields.slot = 'Pick a time.';

  // Required: without a key the booking id would depend only on email and slot, which anyone could work out.
  const retryKey = typeof body.retryKey === 'string' ? body.retryKey : '';
  if (!RETRY_KEY_PATTERN.test(retryKey)) fields.retryKey = 'Please reload the page and try again.';

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, email, emailNorm: email.toLowerCase(), company, answers, from, utm, slotMs, slotIso, retryKey } };
}
