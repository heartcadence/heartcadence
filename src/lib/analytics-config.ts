// What the analytics feature is allowed to load, worked out once from the build settings.
// Pages (to decide what to render) and the headers file (to decide which hosts the CSP allows)
// both call resolveAnalytics(), so the two can never disagree.
//
// A vendor counts as configured only when the switch PUBLIC_FEATURE_ANALYTICS is on AND its own id is present and well formed:
//   PUBLIC_POSTHOG_KEY   the PostHog project key (starts with phc_). Public by design, still set in Cloudflare, not in git.
//   PUBLIC_POSTHOG_HOST  optional, https://us.i.posthog.com (default) or https://eu.i.posthog.com. Region: docs/open-decisions.md.
//   PUBLIC_GTM_ID        the Google Tag Manager id (GTM-XXXXXXX).
// PUBLIC_FEATURE_ANALYTICS_COOKIELESS (needs the analytics switch and PostHog) adds cookieless counting of visitors outside
// the opt-in regions who turn analytics off: docs/integrations/analytics-consent.md, "Cookieless counting".
import { flagOn, type Env } from './flags';

export interface AnalyticsConfig {
  enabled: boolean; // switch on AND at least one vendor configured
  posthog: { key: string; host: string; assetsHost: string } | null;
  gtmId: string | null;
  cookieless: boolean; // count visitors outside the opt-in regions who turn analytics off, with no id and nothing stored
}

const POSTHOG_KEY = /^phc_[A-Za-z0-9]{20,80}$/;
const POSTHOG_HOST = /^https:\/\/(us|eu)\.i\.posthog\.com$/;
const GTM_ID = /^GTM-[A-Z0-9]{4,10}$/;

export function resolveAnalytics(env: Env): AnalyticsConfig {
  if (!flagOn(env, 'ANALYTICS')) return { enabled: false, posthog: null, gtmId: null, cookieless: false };

  const key = (env.PUBLIC_POSTHOG_KEY ?? '').trim();
  const host = (env.PUBLIC_POSTHOG_HOST ?? '').trim() || 'https://us.i.posthog.com';
  const hostMatch = POSTHOG_HOST.exec(host);
  const gtm = (env.PUBLIC_GTM_ID ?? '').trim();

  // A host that is not one of PostHog's two cloud addresses (a proxy, for example) is refused until it is reviewed.
  const posthog = POSTHOG_KEY.test(key) && hostMatch ? { key, host, assetsHost: `https://${hostMatch[1]}-assets.i.posthog.com` } : null;
  const gtmId = GTM_ID.test(gtm) ? gtm : null;
  const cookieless = posthog !== null && flagOn(env, 'ANALYTICS_COOKIELESS');
  return { enabled: posthog !== null || gtmId !== null, posthog, gtmId, cookieless };
}

// For pages and components.
export const analytics = (): AnalyticsConfig => resolveAnalytics(import.meta.env as Env);
