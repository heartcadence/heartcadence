// Booking settings in one place. Change a number here and rebuild; nothing else needs to move.
// Values listed in docs/open-decisions.md are defaults that still need the owner's approval.

export const BOOKING = {
  // The business time zone. Hours below are wall-clock hours in this zone.
  timeZone: 'America/Toronto',
  // Length of the call, and the step between start times.
  slotMinutes: 30,
  // First start time and the hour by which every call must have ended (9 to 5).
  startHour: 9,
  endHour: 17,
  // Monday to Friday only; weekends are never offered.
  weekdaysOnly: true,
  // The earliest bookable start is this many hours from now. With a 9-to-5 day, a booking made after 9:00 therefore
  // starts no sooner than 9:00 on the next business day (owner's rule, 2026-12-07).
  noticeHours: 8,
  // The last bookable day is this many business days after today (today does not count).
  horizonBusinessDays: 10,
  // Break kept free either side of anything already on the calendar, booked calls and other meetings alike.
  bufferMinutes: 30,
  // Add a Google Meet link to the event.
  addMeetLink: true,
  // Abuse limits.
  maxPerEmailPerDay: 3,
  maxPerIpPerHour: 5,
  // A booking that was claimed but never finished frees its slot after this long.
  pendingExpiryMinutes: 3,
  // Retention: rows are deleted this long after the call date, and the coded IP much sooner.
  retentionMonths: 24,
  ipRetentionDays: 30,
  // How long the slot list may be reused inside one running instance. Create always asks Google again.
  slotCacheSeconds: 20,
} as const;

// Google's address for events and free/busy.
export const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GMAIL_SEND_URL = 'https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media';
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
