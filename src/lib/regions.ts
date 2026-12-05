// Where a visitor must say yes before analytics load (opt-in). Everywhere else analytics are on by default
// with a notice and an easy way to turn them off (opt-out).
// One list, used by the /api/geo function (which answers the browser) and by the Google Consent Mode defaults.
//
// This list is a technical reading of a legal question. It has not been reviewed by a lawyer: Jason and his
// counsel own it. Do not narrow it without their agreement. Source of the starting list: the sister project's
// reviewed note (Quebec Law 25, EEA, UK, Switzerland, plus Colombia and Nigeria).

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
