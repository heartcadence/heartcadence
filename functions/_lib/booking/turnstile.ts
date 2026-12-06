// Cloudflare Turnstile check on the server (Siteverify). The widget alone protects nothing: a token is only a string.
// A token is valid for 300 seconds and can be checked once. Fails closed: with no secret set, or if Siteverify cannot be
// reached, the booking is refused rather than let through.
// Preview uses Cloudflare's always-pass test keys; only Production uses real keys (see docs/integrations/booking.md).
import { TURNSTILE_VERIFY_URL } from './config.ts';
import type { Env } from './http.ts';

export type TurnstileResult = { ok: true } | { ok: false; status: 400 | 503; error: 'turnstile_failed' | 'turnstile_unavailable' };

export async function verifyTurnstile(env: Env, token: unknown, ip: string): Promise<TurnstileResult> {
  const key = env.TURNSTILE_SECRET_KEY;
  if (!key) {
    console.error('booking: TURNSTILE_SECRET_KEY is not set');
    return { ok: false, status: 503, error: 'turnstile_unavailable' };
  }
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return { ok: false, status: 400, error: 'turnstile_failed' };
  let outcome: { success?: boolean; 'error-codes'?: string[] };
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: key, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ok: false, status: 503, error: 'turnstile_unavailable' };
    outcome = (await res.json()) as typeof outcome;
  } catch {
    return { ok: false, status: 503, error: 'turnstile_unavailable' };
  }
  if (outcome.success !== true) {
    // Error codes hold no personal data. invalid-input-secret means our own setting is wrong, not the visitor's token.
    const codes = outcome['error-codes'] ?? [];
    console.warn('booking: Turnstile rejected a token:', codes.join(','));
    if (codes.includes('invalid-input-secret')) return { ok: false, status: 503, error: 'turnstile_unavailable' };
    return { ok: false, status: 400, error: 'turnstile_failed' };
  }
  return { ok: true };
}
