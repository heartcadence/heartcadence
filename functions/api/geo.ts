// GET /api/geo: tells the browser whether this visitor is in a place where analytics need a yes first (opt-in).
// Cloudflare Pages Function. Reads only Cloudflare's own edge data (request.cf); nothing is stored or logged and
// no third party is called. The browser calls it once per visitor who has not yet chosen, never per page view,
// because every call counts against the shared 100,000 requests a day (docs/free-tier-guardrails.md).
//
// The answer is one yes/no (restricted). The list of regions lives in src/lib/regions.ts.
// [CONFIRM] request.cf.regionCode on Pages Functions is not documented in the project notebook. Until it has been
// seen on a real preview, a Canadian visitor with no region is treated as restricted (see isRestricted).
//
// _headers does not apply to Function responses (verified 2026-12-04), so the security headers are set here.
// This endpoint is deployed whether or not the analytics switch is on; with the switch off nothing calls it.
import { isRestricted } from '../../src/lib/regions';

interface Ctx { request: Request }

const HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });

export const onRequestGet = async ({ request }: Ctx) => {
  try {
    const cf = (request as Request & { cf?: { country?: unknown; regionCode?: unknown } }).cf;
    return json(200, { restricted: isRestricted(cf?.country, cf?.regionCode) });
  } catch {
    // Even a failure answers in JSON, and the browser treats it as restricted.
    return json(500, { restricted: true, error: 'geo_unavailable' });
  }
};

// Any other method: a JSON 405, never a bare error page.
export const onRequest = async () => json(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
