// Shared plumbing for the booking Functions: settings type, JSON replies with security headers, request checks.
import { flagOn } from '../../../src/lib/flags.ts';
import { withTablePrefix } from '../table-prefix.js';

interface D1Result { meta?: { changes?: number } }
export interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<D1Result>;
}
export interface D1Like { prepare(sql: string): D1Stmt }

export interface Env {
  // D1 binding for the bookings table. It points at the scorecard databases (hci-scorecards in Production,
  // hci-scorecards-dev in Preview); booking uses only its own table there, never the scorecard one.
  // A separate binding name from the one the scorecards use, so each feature reaches only its own table.
  BOOKING_DB?: D1Like;
  // Preview only: the dev copies of the HCI apps share one database, where the website's tables are scorecards_*.
  TABLE_PREFIX?: string;
  PUBLIC_FEATURE_BOOKING?: string;
  GOOGLE_CALENDAR_ID?: string;
  // Optional JSON list naming the host (see hosts.ts). Unset = one host built from GOOGLE_CALENDAR_ID and the notify settings.
  BOOKING_HOSTS?: string;
  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REFRESH_TOKEN?: string;
  GMAIL_SENDER?: string;
  NOTIFY_TO?: string;
  BOOKING_NOTIFY_TO?: string;
  BOOKING_TEST_LABEL?: string;
  TURNSTILE_SECRET_KEY?: string;
  // Secret key for the coded IP address (HMAC). Unset or under 16 characters = no IP is stored and the per-IP limit is off.
  BOOKING_IP_SECRET?: string;
}

export interface Ctx {
  request: Request;
  env: Env;
  waitUntil?: (p: Promise<unknown>) => void;
}

// Function responses do not get public/_headers, so the security headers are set here.
const HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });

export const bookingEnabled = (env: Env): boolean => flagOn({ PUBLIC_FEATURE_BOOKING: env.PUBLIC_FEATURE_BOOKING }, 'BOOKING');

// Adds the table prefix where one is set (Preview). With none, as in Production, the request is left as it is.
export const scopeDatabase = (ctx: Ctx): Ctx =>
  ctx.env.TABLE_PREFIX ? { ...ctx, env: { ...ctx.env, BOOKING_DB: withTablePrefix(ctx.env.BOOKING_DB, ctx.env.TABLE_PREFIX) } } : ctx;

// Runs a handler and turns anything it throws into a JSON reply, never a bare 500.
export async function guard(ctx: Ctx, handler: () => Promise<Response>): Promise<Response> {
  try {
    if (!bookingEnabled(ctx.env)) return json(404, { ok: false, error: 'not_found' });
    return await handler();
  } catch (e) {
    console.error('booking: unexpected error:', e instanceof Error ? e.name : 'unknown');
    return json(500, { ok: false, error: 'server_error' });
  }
}

export const notAllowed = (allow: string) => json(405, { ok: false, error: 'method_not_allowed' }, { Allow: allow });

// The browser sends Origin on a POST. It must be this site's own origin (so previews and local runs work too).
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  return !!origin && origin === new URL(request.url).origin;
}

export const isJson = (request: Request): boolean => /^application\/json\b/i.test(request.headers.get('Content-Type') ?? '');

// One line, no control characters, capped. Stops header injection in email and tidies stored text.
export const clean = (v: unknown, max = 200): string =>
  String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Longer free text: keeps line breaks, drops other control characters.
export const cleanText = (v: unknown, max = 1000): string =>
  String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Keyed hash (HMAC-SHA256). Unlike a plain hash, it cannot be recomputed for every possible IP address by anyone who lacks the secret.
export async function hmacHex(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const MIN_IP_SECRET_LENGTH = 16;

export const EMAIL_PATTERN = /^[^\s@<>",;()\\]+@[^\s@<>",;()\\]+\.[^\s@<>",;()\\]{2,}$/;
