// Browser side of the consent-region check. Used only to pick which consent screen a visitor with no saved
// choice sees. It is never a substitute for their own choice and it fails toward the strict screen.
//
// Order of checks:
//  1. Global Privacy Control or Do Not Track (browser settings that say "do not track me"): treated as restricted, no request made.
//     The visitor can still choose Accept, and PostHog is configured not to override that (respect_dnt false).
//  2. A saved answer from the last 24 hours (so a visitor who has not yet chosen does not call the function on every page).
//  3. One request to /api/geo (same site, reads Cloudflare's own edge data; no third party sees the visitor).
//  Any error, timeout or odd answer means restricted. A failed lookup is remembered for 10 minutes only.

const CACHE_KEY = 'hci_region_v1';
const OK_TTL_MS = 24 * 60 * 60 * 1000;
const FAIL_TTL_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 2500;

export interface Jurisdiction {
  restricted: boolean;
  source: 'signal' | 'cache' | 'lookup' | 'fail_safe';
}

// True when the browser sends Global Privacy Control or Do Not Track. Also used at startup, so a saved "on by default"
// choice stops applying once a visitor's browser starts sending the signal.
export function privacySignal(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string | null };
  const dnt = [nav.doNotTrack, (window as unknown as { doNotTrack?: string | null }).doNotTrack].some((v) => v === '1' || v === 'yes');
  return nav.globalPrivacyControl === true || dnt;
}

export async function checkJurisdiction(): Promise<Jurisdiction> {
  if (privacySignal()) {
    return { restricted: true, source: 'signal' };
  }

  try {
    const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null') as { restricted?: unknown; at?: unknown; ok?: unknown } | null;
    if (cached && typeof cached.restricted === 'boolean' && typeof cached.at === 'number') {
      const age = Date.now() - cached.at;
      if (age >= 0 && age < (cached.ok === true ? OK_TTL_MS : FAIL_TTL_MS)) return { restricted: cached.restricted, source: 'cache' };
    }
  } catch {
    /* unreadable cache: look up again */
  }

  let result: Jurisdiction;
  let ok = false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('/api/geo', { signal: controller.signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
    if (!res.ok) throw new Error('geo_status');
    const data = (await res.json()) as { restricted?: unknown };
    if (typeof data.restricted !== 'boolean') throw new Error('geo_shape');
    result = { restricted: data.restricted, source: 'lookup' };
    ok = true;
  } catch {
    result = { restricted: true, source: 'fail_safe' };
  } finally {
    clearTimeout(timer);
  }

  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ restricted: result.restricted, ok, at: Date.now() }));
  } catch {
    /* storage blocked: the visitor is asked again next page, which is the strict outcome */
  }
  return result;
}
