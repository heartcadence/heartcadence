// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { headersIntegration } from './src/integrations/headers.ts';
// BEGIN blog
import { blogSerialize } from './src/lib/blog-dates.mjs';
// END blog
import { landingSitemapFilter } from './src/lib/landing-index.mjs'; // landing
import { analyticsIntegration } from './src/integrations/analytics.ts';

const landingListed = landingSitemapFilter(); // landing

export default defineConfig({
  site: 'https://heartcadence.com',
  trailingSlash: 'ignore',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'fr'],
    routing: { prefixDefaultLocale: false },
  },
  // Scorecards stay out of the sitemap until launch. Remove the filter then.
  // /fr/ stays out while the site is English only.
  // No lastmod: it was the build time for every URL, which tells search engines nothing. Real dates come with the blog.
  // One integration per line, so a feature adds or removes a single line.
  integrations: [
    // blog: real lastmod for blog pages only (src/lib/blog-dates.mjs); other URLs are untouched
    // landing: an ad page is listed only when its file says noindex: false (src/lib/landing-index.mjs)
    sitemap({ filter: (page) => !page.includes('/scorecards/') && landingListed(page) && !page.includes('/fr/'), serialize: blogSerialize() }),
    headersIntegration(),
    analyticsIntegration(),
  ],
  vite: { plugins: [tailwindcss()] },
});
