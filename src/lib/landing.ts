// Ad landing pages. They exist only while PUBLIC_FEATURE_LANDING is "true" at build time.
// With the switch off, getLandingPages() returns nothing, so no /lp/ page is built.
import { getCollection, type CollectionEntry } from 'astro:content';
import { featureOn } from './flags';

export type LandingEntry = CollectionEntry<'landing'>;

export const landingOn = (): boolean => featureOn('LANDING');

export async function getLandingPages(): Promise<LandingEntry[]> {
  if (!landingOn()) return [];
  const pages = await getCollection('landing');
  return pages.sort((a, b) => a.id.localeCompare(b.id));
}

export const landingPath = (page: LandingEntry): string => `/lp/${page.id}/`;

// Paragraphs in a section body are separated by a blank line.
export const paragraphs = (body: string): string[] => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
