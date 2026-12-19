import { sendGTMEvent } from '@next/third-parties/google';

// Pushes a GTM custom event ({ event, ...params }) onto the dataLayer. GTM
// forwards these to GA4 via a "Custom Event" trigger plus a GA4 Event tag.
//
// Use sendGTMEvent, not sendGAEvent: the site loads <GoogleTagManager>, not
// <GoogleAnalytics>, and sendGAEvent silently no-ops unless the latter is
// mounted. sendGTMEvent also creates the dataLayer if GTM hasn't loaded yet,
// so events fired before the container script arrives are queued, not lost.
export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === 'undefined') return;
  sendGTMEvent({ event: name, ...params });
}
