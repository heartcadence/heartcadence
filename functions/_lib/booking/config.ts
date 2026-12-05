// Booking settings in one place. Change a number here and rebuild; nothing else needs to move.
// Every value marked [CONFIRM] is a default chosen from the 2026-12-04 call and still needs Jason's yes.

export const BOOKING = {
  // The business time zone. Hours below are wall-clock hours in this zone.
  timeZone: 'America/Toronto',
  // Length of the call, and the step between start times.
  slotMinutes: 30,
  // First start time and the hour by which every call must have ended (9 to 5).
  startHour: 9,
  endHour: 17,
  // Monday to Friday only. [CONFIRM] weekends are never offered.
  weekdaysOnly: true,
  // The earliest bookable start is this many hours from now, and the last is this many days from now.
  noticeHours: 4,
  horizonDays: 14,
  // Gap kept free either side of anything already on the calendar. [CONFIRM] 0 means back to back is allowed.
  bufferMinutes: 0,
  // Add a Google Meet link to the event. [CONFIRM] the plan says "video or phone call".
  addMeetLink: true,
  // Abuse limits.
  maxPerEmailPerDay: 3,
  maxPerIpPerHour: 5,
  // A booking that was claimed but never finished frees its slot after this long.
  pendingExpiryMinutes: 3,
  // Retention [CONFIRM with Jason]: rows are deleted this long after the call date, and the coded IP much sooner.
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
