type EventParams = Record<string, string | number | boolean>;
type DataLayerWindow = Window & { dataLayer?: unknown[] };

// Sends a GA4 event as a gtag command on the dataLayer. The Google tag that
// the GTM container loads picks these up directly, so no per-event tag or
// trigger has to be configured in GTM. Commands pushed before the container
// script arrives stay queued and are sent once it loads.
export function trackEvent(name: string, params: EventParams = {}) {
  if (typeof window === 'undefined') return;
  const w = window as DataLayerWindow;
  w.dataLayer = w.dataLayer ?? [];
  gtag('event', name, params);
}

// gtag only recognises commands pushed as an `arguments` object; a plain
// array is ignored.
function gtag(..._command: [string, string, EventParams]) {
  // eslint-disable-next-line prefer-rest-params
  (window as DataLayerWindow).dataLayer!.push(arguments);
}
