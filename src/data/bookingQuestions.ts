// The questions shown before a visitor picks a time. They are data, so the owner can change them without touching code.
// Both the booking page and the booking Function read this file, so a question added here is asked and checked.
//
// Owner decision (2026-12-07): one short line on the issue, asked only when the visitor did not come from a landing
// page (see bookingSources.ts). A visitor from a listed landing page skips it, so the server does not require it then.
// Voice: plain, short sentences, Canadian spelling, no em dashes, no exclamation marks.

export interface BookingQuestion {
  id: string; // letters, digits and underscores; stored with the booking, so do not reuse an id for a new meaning
  label: string;
  help?: string;
  type: 'text' | 'textarea' | 'select';
  required: boolean;
  maxLength: number;
  options?: string[]; // for type "select": the visitor must choose one of these
  placeholder?: boolean;
}

export const BOOKING_QUESTIONS: BookingQuestion[] = [
  {
    id: 'issue',
    label: 'In a sentence, what issue would you like to talk about?',
    type: 'text',
    required: true,
    maxLength: 300,
  },
];

export const bookingQuestionsAreFinal = (): boolean => BOOKING_QUESTIONS.every((q) => !q.placeholder);
