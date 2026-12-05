// Content-Security-Policy hosts for the booking feature: Cloudflare Turnstile's script and iframe.
// Source: Cloudflare Turnstile docs, "Content Security Policy" (script-src and frame-src for https://challenges.cloudflare.com),
// read 2026-12-05. Nothing is added unless the booking switch is on AND a Turnstile site key is set for this build.
// frame-src is a new directive here, so it must also keep 'self': once frame-src exists it replaces default-src for frames.
import { flagOn } from '../lib/flags.ts';
import type { HeaderSources, Sources } from '../lib/csp.ts';

const booking: HeaderSources = {
  id: 'booking',
  sources: (env): Sources => {
    if (!flagOn(env, 'BOOKING') || !env.PUBLIC_TURNSTILE_SITE_KEY) return {};
    return {
      'script-src': ['https://challenges.cloudflare.com'],
      'frame-src': [`'self'`, 'https://challenges.cloudflare.com'],
    };
  },
};

export default booking;
