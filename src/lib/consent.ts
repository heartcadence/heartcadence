// The visitor's analytics choice, kept in their own browser (localStorage). Browser code only.
// Two kinds of record:
//   explicit: the visitor clicked Accept, Reject or Turn off.
//   implied:  the visitor is outside the opt-in regions and analytics were switched on by default (with a notice).
// Anything that goes wrong (storage blocked, bad data) reads as "no consent": the failure is always the strict one.

const KEY = 'hci_consent_v1';
export const CONSENT_EVENT = 'hci:consent-changed';

export interface ConsentState {
  analytics: boolean;
  updatedAt: string;
  implied?: boolean;
}

// True when the browser sends Global Privacy Control or Do Not Track.
export function privacySignal(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string | null };
  const dnt = [nav.doNotTrack, (window as unknown as { doNotTrack?: string | null }).doNotTrack].some((v) => v === '1' || v === 'yes');
  return nav.globalPrivacyControl === true || dnt;
}

export function readConsent(): ConsentState | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ConsentState>;
    if (typeof v.analytics !== 'boolean') return null;
    // A choice made by default (implied) does not outlast a privacy signal: it reads as no choice, so every reader
    // (loaders, event sink, landing pages) agrees and the visitor is asked. A choice made by clicking stands.
    if (v.implied && privacySignal()) return null;
    return { analytics: v.analytics, updatedAt: String(v.updatedAt ?? ''), ...(v.implied ? { implied: true } : {}) };
  } catch {
    return null;
  }
}

// Saves the choice and tells the loaders. When the choice cannot be saved (storage blocked, private mode)
// nothing is announced as granted: a grant that cannot be remembered is not recorded, and the visitor is asked again.
export function writeConsent(analytics: boolean, options?: { implied?: boolean }): ConsentState | null {
  const state: ConsentState = { analytics, updatedAt: new Date().toISOString(), ...(options?.implied ? { implied: true } : {}) };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    if (analytics) return null;
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: state }));
  return state;
}

export function hasAnalyticsConsent(): boolean {
  return readConsent()?.analytics === true;
}
