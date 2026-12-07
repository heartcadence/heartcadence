// Time maths for booking slots. Pure functions, no network.
//
// Three rules from earlier projects are kept here on purpose:
//  1. One Intl.DateTimeFormat per time zone, created once for the life of the instance. Building one is the expensive
//     call and the free plan allows only 10 ms of CPU per request.
//  2. Days are walked as calendar dates (year, month, day), never as 24-hour steps from a UTC cursor. A cursor at UTC
//     midnight is still the previous day in a zone behind UTC, which drops or repeats a local day. The walk is also
//     padded by one day at each end and trimmed by the range checks below.
//  3. A day's start and end are converted once, and every slot between is added in minutes. If a clock change falls
//     inside the working hours (it does not in Toronto, where it happens at 2 a.m.), each slot is converted separately.

export interface SlotRules {
  timeZone: string;
  slotMinutes: number;
  startHour: number;
  endHour: number;
  weekdaysOnly: boolean;
  noticeHours: number;
  horizonBusinessDays: number;
}

export interface Slot {
  /** Start, as milliseconds since 1970 (UTC). */
  start: number;
  /** The local calendar date in the business zone, YYYY-MM-DD. */
  date: string;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

/** The wall-clock reading of an instant in a zone. */
export function localParts(ms: number, timeZone: string): LocalParts {
  const p: Record<string, string> = {};
  for (const part of formatter(timeZone).formatToParts(ms)) p[part.type] = part.value;
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour) % 24,
    minute: Number(p.minute),
    second: Number(p.second),
    weekday: WEEKDAYS[p.weekday] ?? 0,
  };
}

/** How far the zone is ahead of UTC at an instant, in milliseconds (negative for Toronto). */
export function offsetMs(ms: number, timeZone: string): number {
  const p = localParts(ms, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** The instant at which the wall clock in the zone reads this time. Run twice because the offset depends on the answer. */
export function zonedWallToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): number {
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const first = naive - offsetMs(naive, timeZone);
  return naive - offsetMs(first, timeZone);
}

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

const isBusinessDay = (weekday: number, rules: SlotRules) => !rules.weekdaysOnly || (weekday !== 0 && weekday !== 6);

/**
 * Every start time the rules allow, oldest first.
 * Earliest: now plus the notice period. With 8 hours notice and a 9-to-5 day this also gives the owner's rule: once the
 * business day has under 8 hours left, nothing today qualifies, so the first time shown is 9:00 on the next business day.
 * Latest: the end of the Nth business day after today (today does not count), in the business time zone.
 */
export function generateSlots(nowMs: number, rules: SlotRules): Slot[] {
  const { timeZone, slotMinutes, startHour, endHour } = rules;
  const earliest = nowMs + rules.noticeHours * 3_600_000;
  const today = localParts(nowMs, timeZone);
  let lastDay = Date.UTC(today.year, today.month - 1, today.day);
  for (let counted = 0; counted < rules.horizonBusinessDays; ) {
    lastDay += DAY;
    if (isBusinessDay(new Date(lastDay).getUTCDay(), rules)) counted += 1;
  }
  const first = localParts(earliest, timeZone);
  const firstDay = Date.UTC(first.year, first.month - 1, first.day) - DAY;
  const out: Slot[] = [];

  for (let d = firstDay; d <= lastDay; d += DAY) {
    const cal = new Date(d);
    const year = cal.getUTCFullYear();
    const month = cal.getUTCMonth() + 1;
    const day = cal.getUTCDate();
    if (!isBusinessDay(cal.getUTCDay(), rules)) continue;

    const dayStart = zonedWallToUtc(year, month, day, startHour, 0, timeZone);
    const dayEnd = zonedWallToUtc(year, month, day, endHour, 0, timeZone);
    const steady = dayEnd - dayStart === (endHour - startHour) * 3_600_000;
    const date = `${year}-${pad(month)}-${pad(day)}`;

    for (let minutes = startHour * 60; minutes + slotMinutes <= endHour * 60; minutes += slotMinutes) {
      const start = steady
        ? dayStart + (minutes - startHour * 60) * 60_000
        : zonedWallToUtc(year, month, day, Math.floor(minutes / 60), minutes % 60, timeZone);
      if (start < earliest) continue;
      out.push({ start, date });
    }
  }
  return out;
}

/** True when this exact start is one the rules would offer right now. */
export function isOfferedStart(startMs: number, nowMs: number, rules: SlotRules): boolean {
  return generateSlots(nowMs, rules).some((s) => s.start === startMs);
}

export interface Busy { start: number; end: number }

/** True when the slot, widened by the buffer, overlaps any busy block. */
export function overlapsBusy(startMs: number, endMs: number, busy: Busy[], bufferMs: number): boolean {
  return busy.some((b) => startMs < b.end + bufferMs && endMs > b.start - bufferMs);
}

export function groupByDate(slots: Slot[]): { date: string; slots: string[] }[] {
  const days: { date: string; slots: string[] }[] = [];
  for (const s of slots) {
    let day = days[days.length - 1];
    if (!day || day.date !== s.date) {
      day = { date: s.date, slots: [] };
      days.push(day);
    }
    day.slots.push(new Date(s.start).toISOString());
  }
  return days;
}
