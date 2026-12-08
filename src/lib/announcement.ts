// The announcement banner and the "arrived from the banner" display hint. Switch: PUBLIC_FEATURE_ANNOUNCEMENT.
// With the switch off nothing here changes a page, so the built site is identical to a build without it.
import { featureOn } from './flags';
import { ANNOUNCEMENT, type Announcement } from '../data/announcement';

export const announcementOn = (): boolean => featureOn('ANNOUNCEMENT');

// The banner's link carries ?via=home-banner. It is only a display hint for the page it opens: a focused landing
// page shows the full site menu to a visitor who came from the banner. It is not stored and not sent anywhere.
export const VIA_PARAM = 'via';
export const VIA_HOME_BANNER = 'home-banner';
export const VIA_CLASS = 'via-home-banner';

const withVia = (href: string): string => `${href}${href.includes('?') ? '&' : '?'}${VIA_PARAM}=${VIA_HOME_BANNER}`;

// The banner to show, or null: switch off, no entry, or past its end date when the site is built.
export function activeAnnouncement(now: Date = new Date()): Announcement | null {
  if (!announcementOn() || !ANNOUNCEMENT) return null;
  const { endDate } = ANNOUNCEMENT;
  if (endDate && now.getTime() > new Date(`${endDate}T23:59:59-05:00`).getTime()) return null;
  return { ...ANNOUNCEMENT, href: withVia(ANNOUNCEMENT.href) };
}

// Runs in the head before the page paints (like the theme script), so the menu appears with no flicker or shift.
// Without JavaScript the page keeps its focused look, which is the safe default.
export const viaScript = `(function(){try{if(new URLSearchParams(location.search).get('${VIA_PARAM}')==='${VIA_HOME_BANNER}')document.documentElement.classList.add('${VIA_CLASS}')}catch(e){}})();`;

// Hides the menu marked data-via-nav unless the visitor came from the banner.
export const viaStyle = `html:not(.${VIA_CLASS}) [data-via-nav]{display:none!important}`;
