// The questions shown before a visitor picks a time. They are data, so the owner can change them without touching code.
// Both the booking page and the booking Function read this file, so a question added here is asked and checked.
//
// PLACEHOLDER: the owner will supply the first-call question template. Every entry below is a stand-in
// (placeholder: true) so the flow can be built and tested. Replace the list, then set placeholder to false or remove it.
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
    id: 'business',
    label: 'PLACEHOLDER: What does your business do?',
    help: 'A sentence or two is plenty.',
    type: 'textarea',
    required: true,
    maxLength: 600,
    placeholder: true,
  },
  {
    id: 'topic',
    label: 'PLACEHOLDER: What would you like to talk about?',
    type: 'select',
    required: true,
    maxLength: 80,
    options: ['Phone, contact centre or customer service tools', 'Network, security or IT support', 'Government contracts and bids', 'Not sure yet'],
    placeholder: true,
  },
  {
    id: 'goal',
    label: 'PLACEHOLDER: What would make this call worth your time?',
    type: 'textarea',
    required: false,
    maxLength: 600,
    placeholder: true,
  },
];

export const bookingQuestionsAreFinal = (): boolean => BOOKING_QUESTIONS.every((q) => !q.placeholder);
