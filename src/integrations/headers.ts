// Astro integration: after the site is built, rewrites the Content-Security-Policy line in dist/_headers
// from the features switched on in THIS build (see src/lib/csp.ts). It runs inside the Astro build, so it works
// whatever build command Cloudflare Pages is set to.
// public/_headers keeps today's literal policy as the fallback: if this integration is ever removed,
// the site still ships a valid policy (without any feature's hosts).
//
// A feature registers with one line in src/headers/index.ts (its own file default-exports a HeaderSources object).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import type { AstroIntegration } from 'astro';
import { applyCsp, type HeaderSources } from '../lib/csp';
import * as registry from '../headers';


export function headersIntegration(): AstroIntegration {
  let root = process.cwd();
  return {
    name: 'hci-headers',
    hooks: {
      'astro:config:setup': ({ config }) => {
        root = fileURLToPath(config.root);
      },
      'astro:build:done': ({ dir }) => {
        const file = fileURLToPath(new URL('_headers', dir));
        if (!existsSync(file)) throw new Error('hci-headers: dist/_headers is missing, so no security headers would be served.');

        const features = Object.values(registry) as HeaderSources[];

        // Real build settings win over .env files, the same order Astro uses for its own variables.
        const env = { ...loadEnv('production', root, 'PUBLIC_'), ...process.env } as Record<string, string | undefined>;
        const before = readFileSync(file, 'utf8');
        const after = applyCsp(before, features, env);
        if (after !== before) writeFileSync(file, after);
        console.log(`hci-headers: CSP written (${features.length} feature file(s) registered).`);
      },
    },
  };
}
