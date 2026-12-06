// Content-Security-Policy hosts for the analytics feature (PostHog, Google Tag Manager).
// Present only when PUBLIC_FEATURE_ANALYTICS is on and the vendor's own id is set (see src/lib/analytics-config.ts).
// Google Ads and other tags are NOT here: a new vendor is a new pull request with its own entry.
import { resolveAnalytics } from '../lib/analytics-config';
import type { HeaderSources } from '../lib/csp';

const GTM = 'https://www.googletagmanager.com';

const analytics: HeaderSources = {
  id: 'analytics',
  sources: (env) => {
    const cfg = resolveAnalytics(env);
    const out: Record<string, string[]> = {};
    const add = (directive: string, ...hosts: string[]) => (out[directive] = [...(out[directive] ?? []), ...hosts]);
    if (cfg.posthog) {
      add('script-src', cfg.posthog.assetsHost); // PostHog loads some modules from its assets host
      add('connect-src', cfg.posthog.host, cfg.posthog.assetsHost);
    }
    if (cfg.gtmId) {
      add('script-src', GTM);
      add('connect-src', GTM);
      add('img-src', GTM);
    }
    return out;
  },
};
export default analytics;
