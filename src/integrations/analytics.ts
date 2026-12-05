// With the analytics switch off, the build must not see the analytics component at all: Astro collects a
// component's script and styles from the import graph even when the component is never rendered, which would
// add files and change the CSS of every page. So when the switch is off (or no vendor is configured), this
// swaps the import of Analytics.astro for an empty stand-in. With it on, the real component is used.
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import type { AstroIntegration } from 'astro';
import { resolveAnalytics } from '../lib/analytics-config';

export function analyticsIntegration(): AstroIntegration {
  return {
    name: 'hci-analytics',
    hooks: {
      'astro:config:setup': ({ config, updateConfig }) => {
        const root = fileURLToPath(config.root);
        const env = { ...loadEnv('production', root, 'PUBLIC_'), ...process.env } as Record<string, string | undefined>;
        if (resolveAnalytics(env).enabled) return;
        const stub = fileURLToPath(new URL('../components/analytics/Off.astro', import.meta.url));
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'hci-analytics-off',
                enforce: 'pre',
                resolveId(source: string) {
                  return /components\/analytics\/Analytics\.astro$/.test(source) ? stub : null;
                },
              },
            ],
          },
        });
      },
    },
  };
}
