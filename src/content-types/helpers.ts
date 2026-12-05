// Small building blocks shared by every content schema. Zod is Astro's own copy (astro/zod), so there is no extra package.
import { z } from 'astro/zod';

// A text editor or CMS can save a cleared optional field as '' instead of leaving it out.
// Treat '' as "not set" so an emptied field never fails the build.
// Generic on purpose: a helper typed as a loose Zod shape would erase the field types (lesson P-9).
export const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

// A path on this site ("/images/x.png") or a full https address. Images used for page previews stay on this site,
// so a blog or landing page never loads a picture from another host without a Content-Security-Policy review.
export const sitePath = z
  .string()
  .regex(/^\/(?!\/)[^\s]*$/, 'Use a path on this site that starts with a single "/", for example /images/photo.png');

// An image always comes with text for people who cannot see it.
export const imageWithAlt = z.object({
  src: sitePath,
  alt: z.string().trim().min(5, 'Describe the image in at least 5 characters').max(200),
});

// Small letters and numbers joined by hyphens: "certificate-keys". Used for tags and campaign names.
export const kebab = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and single hyphens, for example "certificate-keys"');

// Dates in files are written as 2026-12-05. They are read as midnight UTC, so show them with timeZone: 'UTC' (lesson P-10).
export const fileDate = z.coerce.date();
