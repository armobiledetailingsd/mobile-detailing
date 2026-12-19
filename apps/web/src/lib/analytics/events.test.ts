import { afterEach, describe, expect, it } from 'vitest';
import { trackEvent } from './events';

type DataLayerWindow = Window & { dataLayer?: unknown[] };

function commands() {
  return ((window as DataLayerWindow).dataLayer ?? []).map((entry) => ({
    isArguments: Object.prototype.toString.call(entry) === '[object Arguments]',
    values: Array.from(entry as ArrayLike<unknown>),
  }));
}

describe('trackEvent', () => {
  afterEach(() => {
    delete (window as DataLayerWindow).dataLayer;
  });

  it('pushes a gtag event command onto the dataLayer', () => {
    trackEvent('generate_lead', { package: 'silver' });

    expect(commands()).toEqual([
      { isArguments: true, values: ['event', 'generate_lead', { package: 'silver' }] },
    ]);
  });

  it('creates the dataLayer if the tag has not loaded yet, so early events queue', () => {
    expect((window as DataLayerWindow).dataLayer).toBeUndefined();

    trackEvent('select_package', { package: 'gold' });

    expect(commands()).toHaveLength(1);
  });

  it('appends to an existing dataLayer', () => {
    (window as DataLayerWindow).dataLayer = [{ event: 'gtm.js' }];

    trackEvent('click_to_call', { location: 'header' });

    expect((window as DataLayerWindow).dataLayer).toHaveLength(2);
  });

  it('sends events with no params', () => {
    trackEvent('view_google_reviews');

    expect(commands()).toEqual([
      { isArguments: true, values: ['event', 'view_google_reviews', {}] },
    ]);
  });
});
