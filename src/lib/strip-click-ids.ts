// Removes advertiser click ids from the addresses that the analytics tool records.
// A click id (gclid, fbclid and similar) identifies one ad click. The analytics tool's automatic page view records the
// full address, so without this the value would be stored. Campaign fields (utm_*) are kept: they name a campaign, not a person.
// Plain code with no browser or page dependencies, so it can be tested on its own (tests/analytics).

export const CLICK_ID_PARAMS = ['gclid', 'gbraid', 'wbraid', 'dclid', 'fbclid', 'msclkid', 'ttclid', 'twclid', 'li_fat_id', 'yclid', '_gl'] as const;

const names = new Set<string>(CLICK_ID_PARAMS);
const HAS_PARAM = new RegExp(`[?&#](?:${CLICK_ID_PARAMS.join('|')})=`, 'i');
const LOOKS_LIKE_ADDRESS = /^(?:https?:)?\/\/|^\//i;

function cleanParams(raw: string): string {
  const params = new URLSearchParams(raw);
  for (const key of [...params.keys()]) if (names.has(key.toLowerCase())) params.delete(key);
  return params.toString();
}

// Returns the address without click ids. Anything that is not an address, or has no click id, comes back unchanged.
export function stripClickIds(value: string): string {
  if (!HAS_PARAM.test(value) || !LOOKS_LIKE_ADDRESS.test(value)) return value;
  try {
    const hasHost = !value.startsWith('/') || value.startsWith('//');
    const url = new URL(value, 'https://placeholder.invalid');
    const search = cleanParams(url.search.slice(1));
    const hash = url.hash.includes('=') ? cleanParams(url.hash.slice(1)) : url.hash.slice(1);
    url.search = search;
    url.hash = hash;
    return hasHost ? url.href : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return value;
  }
}

type Bag = Record<string, unknown>;

function cleanBag(bag: unknown): unknown {
  if (!bag || typeof bag !== 'object') return bag;
  let changed = false;
  const out: Bag = {};
  for (const [key, value] of Object.entries(bag as Bag)) {
    const next = typeof value === 'string' ? stripClickIds(value) : value;
    if (next !== value) changed = true;
    out[key] = next;
  }
  return changed ? out : bag;
}

// Hook for the analytics tool's before_send setting: cleans every event's properties and the person properties it sets.
// An event with no click id comes back as the same object.
export function stripClickIdsFromEvent<T extends { properties?: unknown; $set?: unknown; $set_once?: unknown } | null>(event: T): T {
  if (!event) return event;
  const properties = cleanBag(event.properties);
  const set = cleanBag(event.$set);
  const setOnce = cleanBag(event.$set_once);
  if (properties === event.properties && set === event.$set && setOnce === event.$set_once) return event;
  return { ...event, properties, $set: set, $set_once: setOnce } as T;
}
