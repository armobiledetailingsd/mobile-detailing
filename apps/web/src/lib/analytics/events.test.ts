import { afterEach, describe, expect, it } from 'vitest';
import { trackEvent } from './events';

type DataLayerWindow = Window & { dataLayer?: unknown[] };

describe('trackEvent', () => {
  afterEach(() => {
    delete (window as DataLayerWindow).dataLayer;
  });

  it('pushes a GTM custom event object onto the dataLayer', () => {
    trackEvent('generate_lead', { package: 'silver' });

    expect((window as DataLayerWindow).dataLayer).toContainEqual({
      event: 'generate_lead',
      package: 'silver',
    });
  });

  it('creates the dataLayer if GTM has not loaded yet, so early events queue', () => {
    expect((window as DataLayerWindow).dataLayer).toBeUndefined();

    trackEvent('select_package', { package: 'gold' });

    expect((window as DataLayerWindow).dataLayer).toEqual([
      { event: 'select_package', package: 'gold' },
    ]);
  });

  it('sends events with no params', () => {
    trackEvent('view_google_reviews');

    expect((window as DataLayerWindow).dataLayer).toEqual([{ event: 'view_google_reviews' }]);
  });
});
