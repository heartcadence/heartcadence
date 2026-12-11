// Ad landing pages: plain Markdown files in src/content/landing/. The pages themselves ship in the landing feature.
// The file name is the page address: src/content/landing/certificate-keys.md becomes /lp/certificate-keys/.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { optional, imageWithAlt, kebab, sitePath, fileDate } from './helpers';

// Plain text for the optional design parts below. Like section text, it is shown as written: no links or Markdown.
const line = (max: number) => z.string().trim().min(2).max(max);

export const landingSchema = z.object({
  title: z.string().trim().min(10).max(70),
  description: z.string().trim().min(50).max(160),
  // Campaign name, used to group visits in reports. Not the page address.
  campaign: kebab,
  // How much of the normal site chrome shows: "focused" is the simplified layout for ads, "standard" keeps the full navigation.
  variant: z.enum(['focused', 'standard']).default('focused'),
  ctaLabel: z.string().trim().min(2).max(40),
  // A path on this site or an https link. Defaults to the booking page. With the booking switch off, the page shows the Google Calendar link
  // instead of any /book-a-call/ address (src/lib/bookingLink.ts).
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
  // ---- Optional design parts (BEGIN landing-design). A page without them looks as before. ----
  // A short line above the main heading, naming the topic.
  eyebrow: optional(line(60)),
  // A short note beside the first button, for example "30 minutes".
  ctaNote: optional(line(40)),
  // One figure in a panel beside the heading: a small label, the figure, and a line under it.
  keyFigure: optional(
    z.object({ label: line(40), figure: line(8), text: line(120), footnote: optional(line(120)) }),
  ),
  // Dated steps. Each step shows "In force" once its date has passed at build time, "Coming" before that.
  // With barMax set, each step also gets a bar as long as its figure compared with barMax.
  timeline: optional(
    z.object({
      heading: line(90),
      steps: z
        .array(z.object({ date: fileDate, figure: line(20), value: z.number().positive().optional(), text: line(200) }))
        .min(1)
        .max(5),
      barMax: z.number().positive().optional(),
      source: optional(line(200)),
    }),
  ),
  // A numbered list shown beside the first section, for example what happens on the call.
  checklist: optional(z.object({ heading: line(90), items: z.array(line(160)).min(1).max(8) })),
  // The closing panel with the second button, and a short line under it (for example a partner mention).
  closing: optional(z.object({ heading: line(90), body: z.string().trim().min(10), note: optional(line(240)) })),
  // ---- END landing-design ----
});

export const landing = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/landing' }),
  schema: landingSchema,
});
