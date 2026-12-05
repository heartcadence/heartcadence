// Blog helpers. The blog exists only while PUBLIC_FEATURE_BLOG is "true" at build time.
// With the switch off, getPublishedPosts() returns nothing, so no blog page is built.
import { getCollection, type CollectionEntry } from 'astro:content';
import { featureOn } from './flags';

export type Post = CollectionEntry<'blog'>;

export const blogOn = (): boolean => featureOn('BLOG');

// Published posts, newest first. A draft is never included in a build.
// Only the local preview (npm run dev) shows drafts, so an editor can see a post before publishing it.
export async function getPublishedPosts(): Promise<Post[]> {
  if (!blogOn()) return [];
  const posts = await getCollection('blog', (post) => !post.data.draft || import.meta.env.DEV);
  return posts.sort((a, b) => b.data.publishedDate.valueOf() - a.data.publishedDate.valueOf() || a.id.localeCompare(b.id));
}

export const postPath = (post: Post): string => `/blog/${post.id}/`;

// Dates in files are midnight UTC, so format in UTC or the day can shift (lesson P-10).
export const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

// About 200 words a minute, never less than 1.
export const readingMinutes = (body: string | undefined): number =>
  Math.max(1, Math.ceil((body ?? '').split(/\s+/).filter(Boolean).length / 200));

// Up to three other posts that share a tag, most shared tags first, then newest. Used for "Related articles" links.
export function relatedPosts(post: Post, all: Post[], limit = 3): Post[] {
  const mine = new Set(post.data.tags);
  return all
    .filter((other) => other.id !== post.id)
    .map((other) => ({ other, shared: other.data.tags.filter((tag) => mine.has(tag)).length }))
    .filter((entry) => entry.shared > 0)
    .sort((a, b) => b.shared - a.shared || b.other.data.publishedDate.valueOf() - a.other.data.publishedDate.valueOf() || a.other.id.localeCompare(b.other.id))
    .slice(0, limit)
    .map((entry) => entry.other);
}
