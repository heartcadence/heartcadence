// Builds the Content-Security-Policy (CSP) header for the built site.
// A CSP tells the browser which hosts a page may load scripts from and send data to.
//
// Rules this file keeps:
//  - ONE CSP per path. Browsers enforce every policy they are sent, and Cloudflare joins repeated headers with
//    commas, so two policies on one path would be stricter than either alone. A path that needs a different
//    policy removes the site-wide one with "! Content-Security-Policy" and then sets its own.
//  - Features add hosts through their own file in src/headers/ (see docs/integrations/feature-foundations.md).
//    A feature that is off, or not configured, returns nothing and the policy is today's text, byte for byte.
//  - No hashes and no 'unsafe-eval'. The site already allows inline scripts ('unsafe-inline'), so none are needed.
import type { Env } from './flags';

export type Sources = Record<string, string[]>;

// A feature's contribution: the hosts it needs for this build, or {} when it is off.
export interface HeaderSources {
  id: string;
  sources: (env: Env) => Sources;
  // Optional: paths that need their own policy (for example a booking page that embeds a widget).
  // Each path gets its own block that removes the site-wide policy and sets one of its own.
  paths?: (env: Env) => { path: string; sources: Sources }[];
}

// The policy with every feature off. Order matters: it is the order the line has always had.
const BASE: Sources = {
  'default-src': [`'self'`],
  'script-src': [`'self'`, `'unsafe-inline'`, 'https://static.cloudflareinsights.com'],
  'style-src': [`'self'`, `'unsafe-inline'`],
  'img-src': [`'self'`, 'data:'],
  'font-src': [`'self'`],
  'connect-src': [`'self'`, 'https://cloudflareinsights.com'],
  'frame-ancestors': [`'none'`],
  'base-uri': [`'self'`],
  'form-action': [`'self'`, 'mailto:'],
  'upgrade-insecure-requests': [],
};

export function buildCsp(extra: Sources[]): string {
  const merged: Sources = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, [...v]]));
  for (const sources of extra) {
    for (const [directive, list] of Object.entries(sources)) {
      const current = (merged[directive] ??= []);
      for (const s of list) if (!current.includes(s)) current.push(s);
    }
  }
  return Object.entries(merged)
    .map(([directive, list]) => [directive, ...list].join(' '))
    .join('; ');
}

const CSP_LINE = /^[ \t]+Content-Security-Policy[ \t]*:/i;

// Takes the text of dist/_headers and returns it with the site-wide CSP line replaced by the generated one.
// Throws unless the "/*" block holds exactly one CSP line, so a missing or doubled policy fails the build
// instead of shipping.
export function applyCsp(headersText: string, features: HeaderSources[], env: Env): string {
  const eol = headersText.includes('\r\n') ? '\r\n' : '\n';
  const lines = headersText.split(/\r?\n/);

  const start = lines.findIndex((l) => l.trim() === '/*');
  if (start === -1) throw new Error('headers: no "/*" block in _headers');
  let end = start + 1;
  while (end < lines.length && (/^[ \t]/.test(lines[end]) || lines[end].trim() === '')) end += 1;
  const hits: number[] = [];
  for (let i = start + 1; i < end; i += 1) if (CSP_LINE.test(lines[i])) hits.push(i);
  if (hits.length !== 1) throw new Error(`headers: expected exactly one Content-Security-Policy line under "/*", found ${hits.length}`);

  const indent = /^[ \t]+/.exec(lines[hits[0]])![0];
  lines[hits[0]] = `${indent}Content-Security-Policy: ${buildCsp(features.map((f) => f.sources(env)))}`;

  // Paths with their own policy: a block that first removes the site-wide one, then sets its own.
  // (A browser enforces every CSP it receives, so without the removal line the two policies would combine.)
  const own = features.flatMap((f) => (f.paths?.(env) ?? []).map((p) => ({ ...p, id: f.id })));
  if (own.length > 0) {
    const owner = new Map<string, string>(); // path -> feature id, so a clash names both features
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
    for (const p of own) {
      const other = owner.get(p.path);
      if (other) throw new Error(`headers: "${other}" and "${p.id}" both set a policy for "${p.path}"; one policy per path`);
      owner.set(p.path, p.id);
      lines.push('', p.path, '  ! Content-Security-Policy', `  Content-Security-Policy: ${buildCsp([...features.map((f) => f.sources(env)), p.sources])}`);
    }
    lines.push('');
  }
  return lines.join(eol);
}
