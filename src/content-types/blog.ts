// Blog posts: plain Markdown files in src/content/blog/. The blog pages themselves ship in the blog feature.
// A missing or invalid field fails the build, so a broken post can never reach the live site.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { optional, imageWithAlt, kebab, fileDate } from './helpers';

export const blogSchema = z
  .object({
    // Search results cut titles near 60 characters and the site adds " | Heart Cadence Inc.", so keep it short.
    title: z.string().trim().min(10).max(70),
    // Search results cut descriptions near 160 characters.
    description: z.string().trim().min(50).max(160),
    publishedDate: fileDate,
    updatedDate: optional(fileDate),
    author: z.string().trim().min(2).max(80),
    // A page about the author (for example a LinkedIn profile). Search engines and AI tools use it to tell who wrote the post.
    authorUrl: optional(z.url({ protocol: /^https$/ })),
    tags: z.array(kebab).min(1).max(5),
    // Preview picture for social sharing. If set, it needs a description (alt text).
    ogImage: optional(imageWithAlt),
    // Only for a post first published elsewhere. Leave out otherwise: the page's own address is used.
    canonicalUrl: optional(z.url({ protocol: /^https$/ })),
    // Required on purpose: the build fails if it is missing, so a post is never published or hidden by accident.
    // true keeps the post off the live site and out of the sitemap. false publishes it.
    draft: z.boolean(),
  })
  .refine((post) => !post.updatedDate || post.updatedDate >= post.publishedDate, {
    path: ['updatedDate'],
    message: 'updatedDate cannot be earlier than publishedDate',
  });

export const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: blogSchema,
});
