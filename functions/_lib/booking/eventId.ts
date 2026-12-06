// The booking id, which is also the Google Calendar event id.
// Google accepts only base32hex characters: digits 0 to 9 and letters a to v, 5 to 1024 long (lesson P-16).
// A raw UUID has dashes and the letters w to z, so it cannot be used. The id is built from a hash of the visitor's
// email, the slot start and a random retry key made by the visitor's page, so a retry from that page always produces the same
// id and cannot create a second event. The key is what stops anyone else who knows an email from finding the booking: email and
// slot alone are guessable, and a booking found by id is answered without a Turnstile check (lesson: never key an answer on
// guessable data).
// Prefix "hcb": h, c and b are all inside a to v.
import { sha256Hex } from './http.ts';

const ALPHABET = '0123456789abcdefghijklmnopqrstuv';

function base32hex(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export const EVENT_ID_PATTERN = /^[0-9a-v]{5,1024}$/;

export async function bookingId(emailNorm: string, startIso: string, retryKey: string): Promise<string> {
  const hex = await sha256Hex(`hci-booking:v2:${emailNorm}|${startIso}|${retryKey}`);
  const bytes = new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));
  return `hcb${base32hex(bytes).slice(0, 32)}`;
}
