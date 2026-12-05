// Event tracking that does nothing by default. Any page or script may call track(); it is safe everywhere.
// A feature that collects events (analytics, behind visitor consent) registers a sink at runtime with
// setTrackSink(). Until a sink is registered, and whenever it is removed, every call is dropped.
//
// Rules for events: names are verb_noun in snake_case (cta_clicked, booking_confirmed). Properties are plain
// strings, numbers or booleans and never hold names, email addresses, phone numbers or free text.
// The guards below are a safety net, not permission: do not pass such values in the first place.

export type TrackProps = Record<string, string | number | boolean>;
export type TrackSink = (event: string, props: TrackProps) => void;

const EVENT_NAME = /^[a-z]+(_[a-z]+)+$/;
const BLOCKED_KEYS = /(^|_)(email|e_mail|name|phone|tel|message|text|address|password|token)(_|$)/i;

let sink: TrackSink | null = null;

export function setTrackSink(next: TrackSink | null): void {
  sink = next;
}

export function track(event: string, props: Record<string, unknown> = {}): void {
  if (!sink || !EVENT_NAME.test(event)) return;
  const safe: TrackProps = {};
  for (const [key, value] of Object.entries(props)) {
    if (BLOCKED_KEYS.test(key)) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') safe[key] = value;
  }
  try {
    sink(event, safe);
  } catch {
    /* tracking must never break a page */
  }
}
