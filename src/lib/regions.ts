// Where a visitor must say yes before analytics load (opt-in). Everywhere else analytics are on by default
// with a notice and an easy way to turn them off (opt-out).
// One list, used only by the /api/geo function, which tells the browser whether to ask before loading analytics.
// The Google Consent Mode default does not read it: it starts as "denied" for everyone.
//
// This list is a technical reading of a legal question. It has not been reviewed by a lawyer: the owner and
// counsel own it. Starting list: Quebec Law 25, the GDPR and UK GDPR, the Swiss FADP, plus Colombia and Nigeria.

export const RESTRICTED_REGIONS: readonly string[] = [
  'CA-QC', // Quebec: Law 25
  // EEA: GDPR. Every member is listed because neither Cloudflare nor Google gives an "EEA" shorthand.
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
  'GB', 'CH', // United Kingdom, Switzerland
  'CO', 'NG', // Colombia, Nigeria
];

// Cloudflare gives a two-letter country and a region code (for Quebec: country CA, region QC).
// Anything missing or oddly shaped counts as restricted: the check fails toward the stricter choice.
export function isRestricted(country: unknown, region: unknown): boolean {
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) return true;
  // A Canadian visitor with no region cannot be told apart from a Quebec one, so they are treated as restricted.
  if (country === 'CA') return region === 'QC' || typeof region !== 'string' || region === '';
  return RESTRICTED_REGIONS.includes(country);
}
