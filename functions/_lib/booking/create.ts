// POST /api/booking/create: book one slot.
//
// Order matters (each step is there for a reason):
//  1. Cheap checks first: same origin, JSON, size, honeypot, field checks.
//  2. REPLAY before anything else that costs or can fail. The booking id is a hash of email, slot AND a random retry key made
//     by the visitor's page, so only that page can find its own confirmed row and get the stored answer (a Turnstile token is
//     single use, so a real retry could not pass it anyway). Anyone who knows only an email and a slot gets a different id,
//     finds nothing, and goes through Turnstile and the limits like a new booking. Never answer from an id built from guessable
//     data: that would tell a stranger whether, and when, someone booked, and hand out the video link. A replay also runs before
//     the freeBusy check, which would otherwise see our own event as a clash.
//  3. Turnstile, abuse limits, then a live calendar check (never the cached slot list).
//  4. Claim the slot in D1 (the unique index settles races), create the Google event with the deterministic id
//     (a 409 from Google means an earlier attempt already got through), mark confirmed, then email.
//  5. A failure after the claim marks the row failed, which frees the slot. Nothing is left locked.
import { BOOKING } from './config.ts';
import { claim, cleanUp, countByEmail, countByIp, expireStale, getBooking, markConfirmed, markEmailed, markFailed, type BookingRow } from './db.ts';
import { bookingId } from './eventId.ts';
import { confirmationEmail, eventDescription, eventSummary, ownerNoticeEmail } from './emails.ts';
import { sendPlainEmail } from './gmail.ts';
import { createEvent, findEvent, getBusy, GoogleError } from './google.ts';
import { getHost, HostConfigError, type Host } from './hosts.ts';
import { clean, hmacHex, isJson, json, MIN_IP_SECRET_LENGTH, sameOrigin, type Ctx, type D1Like, type Env } from './http.ts';
import { isOfferedStart, overlapsBusy } from './time.ts';
import { syncWithCalendar } from './sync.ts';
import { verifyTurnstile } from './turnstile.ts';
import { validateBody } from './validate.ts';

const MAX_BODY = 20_000;
const SLOT_MS = BOOKING.slotMinutes * 60_000;
let warnedNoIpSecret = false;

interface Confirmed { startIso: string; endIso: string; meetUrl: string | null; reference: string }

const confirmedReply = (c: Confirmed, extra: Record<string, unknown>) =>
  json(200, { ok: true, status: 'confirmed', start: c.startIso, end: c.endIso, timeZone: BOOKING.timeZone, meetUrl: c.meetUrl, reference: c.reference, ...extra });

type MailInput = Parameters<typeof confirmationEmail>[0];

// Emails. A failure is recorded and does not undo the booking. Returns whether the visitor's email went.
async function sendEmails(env: Env, host: Host, db: D1Like, mail: MailInput, waitUntil?: (p: Promise<unknown>) => void): Promise<boolean> {
  const visitor = confirmationEmail(mail);
  const owner = ownerNoticeEmail(mail);
  const [toVisitor, toOwner] = await Promise.allSettled([
    sendPlainEmail(env, { to: mail.email, subject: visitor.subject, text: visitor.text, replyTo: env.GMAIL_SENDER }),
    sendPlainEmail(env, { to: host.notifyTo, subject: owner.subject, text: owner.text, replyTo: `${mail.name.replace(/[<>",]/g, ' ')} <${mail.email}>` }),
  ]);
  const emailed = toVisitor.status === 'fulfilled' ? 1 : 0;
  const problems = [toVisitor, toOwner].flatMap((r, n) => (r.status === 'rejected' ? [`${n === 0 ? 'visitor' : 'owner'}: ${clean((r.reason as Error)?.message, 120)}`] : []));
  const record = markEmailed(db, mail.id, emailed, problems.length ? problems.join('; ') : null).catch(() => undefined);
  if (waitUntil) waitUntil(record);
  else await record;
  return emailed === 1;
}

export async function handleCreate({ request, env, waitUntil }: Ctx): Promise<Response> {
  if (!sameOrigin(request)) return json(403, { ok: false, error: 'bad_origin' });
  if (!isJson(request)) return json(415, { ok: false, error: 'json_required' });

  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { ok: false, error: 'too_large' });
  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { ok: false, error: 'bad_json' });
  }

  // Honeypot: a hidden field people never see. Bots fill it in.
  if (clean(body.website)) return json(400, { ok: false, error: 'rejected' });

  const checked = validateBody(body);
  if (!checked.ok) return json(400, { ok: false, error: 'invalid', fields: checked.fields });
  const input = checked.value;

  const db = env.BOOKING_DB;
  if (!db) return json(503, { ok: false, error: 'not_set_up' });

  const id = await bookingId(input.emailNorm, input.slotIso, input.retryKey);
  const existing = await getBooking(db, id);

  // 2. Replay: already confirmed, so repeat the stored answer and do nothing else.
  if (existing?.status === 'confirmed') {
    return confirmedReply({ startIso: existing.start_utc, endIso: existing.end_utc, meetUrl: existing.meet_url, reference: id }, { replay: true, emailed: existing.emailed === 1 });
  }

  // Host settings are read after the replay above, so a stored confirmed answer never depends on them.
  let host: Host;
  try {
    host = getHost(env);
  } catch (e) {
    console.error('booking:', e instanceof Error ? e.message : 'host settings');
    return json(503, { ok: false, error: e instanceof HostConfigError ? e.code : 'not_set_up' });
  }

  const endMs = input.slotMs + SLOT_MS;
  const endIso = new Date(endMs).toISOString();
  const emailInput = { id, name: input.name, email: input.email, company: input.company, answers: input.answers, from: input.from, utm: input.utm, startMs: input.slotMs, endMs, meetUrl: null as string | null, testLabel: clean(env.BOOKING_TEST_LABEL, 30) };

  // 2b. An unfinished earlier attempt (pending or failed) may have made the Google event and then lost the answer, or the
  // Function may have stopped before the confirmed mark. Ask Google first: if the event is there, the booking is real.
  // This must come before the calendar check, which would see our own event as a clash. Also turns a double click into a success.
  if (existing && existing.status !== 'cancelled') {
    const found = await findEvent(env, host, id);
    if (found) {
      // Only the request that flips the row sends the emails. If the mark itself fails, send anyway (a repeat beats silence).
      const changed = await markConfirmed(db, id, new Date().toISOString(), found.meetUrl).catch(() => {
        console.error('booking: event exists but the confirmed mark failed');
        return true;
      });
      const emailed = existing.emailed === 1 ? true : changed ? await sendEmails(env, host, db, { ...emailInput, meetUrl: found.meetUrl }, waitUntil) : false;
      return confirmedReply({ startIso: input.slotIso, endIso, meetUrl: found.meetUrl, reference: id }, { replay: true, emailed });
    }
  }

  const now = Date.now();
  if (!isOfferedStart(input.slotMs, now, BOOKING)) return json(409, { ok: false, error: 'slot_unavailable' });

  // 3. Turnstile, then limits.
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const turnstile = await verifyTurnstile(env, body.turnstileToken, ip);
  if (!turnstile.ok) return json(turnstile.status, { ok: false, error: turnstile.error });

  const nowIso = new Date(now).toISOString();
  const staleIso = new Date(now - BOOKING.pendingExpiryMinutes * 60_000).toISOString();
  // Coded IP: keyed hash only. With no usable secret nothing is stored and the per-IP limit is off (never a weak fallback).
  const ipSecret = (env.BOOKING_IP_SECRET ?? '').trim();
  if (ip && ipSecret.length < MIN_IP_SECRET_LENGTH && !warnedNoIpSecret) {
    warnedNoIpSecret = true; // once per running instance, not on every request
    console.error('booking: BOOKING_IP_SECRET is not set, so no IP is stored and the per-IP limit is off');
  }
  const ipHash = ip && ipSecret.length >= MIN_IP_SECRET_LENGTH ? await hmacHex(ipSecret, `hci-bookings-ip:${ip}`) : null;
  if (ipHash && (await countByIp(db, ipHash, new Date(now - 3_600_000).toISOString())) >= BOOKING.maxPerIpPerHour) {
    return json(429, { ok: false, error: 'rate_limited' });
  }
  if ((await countByEmail(db, input.emailNorm, new Date(now - 86_400_000).toISOString(), id, staleIso)) >= BOOKING.maxPerEmailPerDay) {
    return json(429, { ok: false, error: 'daily_limit' });
  }

  // Live calendar check for exactly this slot.
  const bufferMs = BOOKING.bufferMinutes * 60_000;
  try {
    const busy = await getBusy(env, host, input.slotMs - bufferMs, endMs + bufferMs, 0);
    if (overlapsBusy(input.slotMs, endMs, busy, bufferMs)) return json(409, { ok: false, error: 'slot_unavailable' });
    // The calendar is free here, so a confirmed booking still held around this time may have been deleted or moved.
    await syncWithCalendar(env, host, db, input.slotMs - bufferMs, endMs + bufferMs, busy);
  } catch (e) {
    console.error('booking: calendar check failed:', e instanceof GoogleError ? e.reason : 'error');
    return json(503, { ok: false, error: 'calendar_unavailable' });
  }

  // 4. Claim the slot. The unique index means only one visitor can hold it.
  await expireStale(db, nowIso, staleIso);
  const outcome = await claim(
    db,
    {
      id, hostId: host.id, nowIso, startIso: input.slotIso, endIso, name: input.name, email: input.email, emailNorm: input.emailNorm, company: input.company,
      // The landing-page label (as from_page) and the campaign tags are kept with the answers: for those visitors they replace the question.
      answersJson: JSON.stringify({ ...input.answers, ...(input.from ? { from_page: input.from } : {}), ...input.utm }), ipHash, userAgent: clean(request.headers.get('User-Agent'), 300),
    },
    existing,
  );
  if (outcome === 'slot_taken') return json(409, { ok: false, error: 'slot_unavailable' });
  if (outcome === 'in_progress') {
    // The same booking is being handled right now (a double click, or a retry that overlapped). Nothing was written.
    const again: BookingRow | null = await getBooking(db, id);
    if (again?.status === 'confirmed') {
      return confirmedReply({ startIso: again.start_utc, endIso: again.end_utc, meetUrl: again.meet_url, reference: id }, { replay: true, emailed: again.emailed === 1 });
    }
    return json(409, { ok: false, error: 'in_progress' });
  }

  let meetUrl: string | null;
  try {
    const created = await createEvent(env, host, {
      id,
      summary: eventSummary(emailInput),
      description: eventDescription(emailInput),
      startIso: input.slotIso,
      endIso,
      timeZone: BOOKING.timeZone,
      attendeeEmail: input.email,
      attendeeName: input.name,
      addMeet: BOOKING.addMeetLink,
    });
    meetUrl = created.meetUrl;
  } catch (e) {
    await markFailed(db, id, new Date().toISOString()).catch(() => undefined);
    const reason = e instanceof GoogleError ? e.reason : 'error';
    console.error('booking: event not created:', reason);
    // 409 here means the event id exists but was deleted on the calendar: the slot is not ours to give.
    if (e instanceof GoogleError && e.status === 409) return json(409, { ok: false, error: 'slot_unavailable' });
    return json(502, { ok: false, error: 'calendar_unavailable' });
  }

  // The event exists. A failure to record it must not turn a real booking into an error.
  let changed = true;
  try {
    changed = await markConfirmed(db, id, new Date().toISOString(), meetUrl);
  } catch {
    console.error('booking: event created but the confirmed mark failed; a retry will repair it');
  }
  // Someone else (an overlapping retry that found our event) already confirmed it and sends the emails.
  if (!changed) return confirmedReply({ startIso: input.slotIso, endIso, meetUrl, reference: id }, { replay: true, emailed: false });

  const emailed = await sendEmails(env, host, db, { ...emailInput, meetUrl }, waitUntil);

  // Retention runs after the reply, so it never slows a booking.
  const tidy = cleanUp(db, Date.now()).catch(() => undefined);
  if (waitUntil) waitUntil(tidy);

  return confirmedReply({ startIso: input.slotIso, endIso, meetUrl, reference: id }, { replay: false, emailed });
}
