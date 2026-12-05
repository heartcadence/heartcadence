// Astro reads this file to find the site's content collections. Do not add schemas here:
// each content type lives in src/content-types/ and is listed in src/content-types/index.ts.
import * as registered from './content-types';

export const collections = { ...registered };
