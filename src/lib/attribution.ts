// Reads campaign details from a page address (the part after "?") so they can be passed to track().
// It reads and returns; it stores nothing and sends nothing. Browser code and build code can both use it.
//
// Sent: the five standard campaign fields, each only if it is short and plain text.
// Not sent: the value of any advertiser click id (gclid and similar). Only the kind of id is noted, because the
// value identifies one click and is not needed to compare campaigns.
import type { TrackProps } from './track';

const CAMPAIGN_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
const CLICK_ID_KINDS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid'] as const;
const PLAIN = /^[A-Za-z0-9 _.,:+~-]{1,100}$/;

export function readAttribution(search: string): TrackProps {
  const params = new URLSearchParams(search);
  const out: TrackProps = {};
  for (const field of CAMPAIGN_FIELDS) {
    const value = params.get(field)?.trim();
    if (value && PLAIN.test(value)) out[field] = value;
  }
  const kind = CLICK_ID_KINDS.find((name) => params.has(name));
  if (kind) out.click_id_type = kind;
  return out;
}
