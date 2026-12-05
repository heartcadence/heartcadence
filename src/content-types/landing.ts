// Ad landing pages: plain Markdown files in src/content/landing/. The pages themselves ship in the landing feature.
// The file name is the page address: src/content/landing/certificate-keys.md becomes /lp/certificate-keys/.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { optional, imageWithAlt, kebab, sitePath } from './helpers';

export const landingSchema = z.object({
  title: z.string().trim().min(10).max(70),
  description: z.string().trim().min(50).max(160),
  // Campaign name, used to group visits in reports. Not the page address.
  campaign: kebab,
  // How much of the normal site chrome shows: "focused" is the simplified layout for ads, "standard" keeps the full navigation.
  variant: z.enum(['focused', 'standard']).default('focused'),
  ctaLabel: z.string().trim().min(2).max(40),
  // A path on this site or an https link. Defaults to the booking page.
  ctaHref: z.union([sitePath, z.url({ protocol: /^https$/ })]).default('/book-a-call/'),
  // Ad pages stay out of search results unless someone turns this off on purpose.
  noindex: z.boolean().default(true),
  heroImage: optional(imageWithAlt),
  // Short sections of text under the main heading. Paragraphs are separated by a blank line.
  sections: z
    .array(
      z.object({
        heading: z.string().trim().min(2).max(90),
        body: z.string().trim().min(10),
      }),
    )
    .min(1)
    .max(8),
});

export const landing = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/landing' }),
  schema: landingSchema,
});
