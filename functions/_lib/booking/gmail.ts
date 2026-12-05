// Plain-text Gmail send for booking emails.
// KNOWN TEMPORARY DUPLICATION: functions/api/scorecard.ts has its own sendGmail(), and the plan is to move that to
// src/lib/server/gmail.ts once Jason's scorecard work lands. This copy is smaller (text only, no attachments) and lives
// inside the booking feature so booking does not wait on, or edit, that file. When the shared helper exists, delete this
// file and import the shared one. Recorded in docs/integrations/booking.md.
import { GMAIL_SEND_URL } from './config.ts';
import { googleToken } from './google.ts';
import type { Env } from './http.ts';

function b64(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

// RFC 2047 encoded word, so accents survive in the subject.
const encodeHeader = (text: string) => (/^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${b64(text)}?=`);

export async function sendPlainEmail(env: Env, msg: { to: string; subject: string; text: string; replyTo?: string }): Promise<void> {
  if (!env.GMAIL_SENDER || !msg.to) throw new Error('Gmail settings are missing');
  const token = await googleToken(env);
  const body = (b64(msg.text.replace(/\r?\n/g, '\r\n')).match(/.{1,76}/g) || []).join('\r\n');
  const headers = [
    `From: Heart Cadence Inc. <${env.GMAIL_SENDER}>`,
    `To: ${msg.to}`,
    msg.replyTo ? `Reply-To: ${msg.replyTo}` : '',
    `Subject: ${encodeHeader(msg.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ].filter(Boolean);
  const res = await fetch(GMAIL_SEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'message/rfc822' },
    body: `${headers.join('\r\n')}\r\n\r\n${body}`,
  });
  if (!res.ok) throw new Error(`Gmail send error ${res.status}`);
}
