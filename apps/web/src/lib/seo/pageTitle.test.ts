import { describe, expect, it } from 'vitest';
import { pageTitle } from './pageTitle';

const SITE = 'AR Mobile Detailing';

describe('pageTitle', () => {
  it('leaves a title without the brand to the layout template', () => {
    expect(pageTitle('Mobile Detailing in Vista, CA', SITE)).toBe('Mobile Detailing in Vista, CA');
  });

  it('marks a title that already ends with the brand as absolute', () => {
    const title = 'Mobile Detailing in Carlsbad, CA | AR Mobile Detailing';
    expect(pageTitle(title, SITE)).toEqual({ absolute: title });
  });

  it('ignores case when matching the brand', () => {
    const title = 'Summer Tips | ar mobile detailing';
    expect(pageTitle(title, SITE)).toEqual({ absolute: title });
  });

  it('does not match the brand inside a longer word', () => {
    expect(pageTitle('Car Mobile Detailing', SITE)).toBe('Car Mobile Detailing');
  });

  it('does not match the brand mid-title', () => {
    const title = 'AR Mobile Detailing Reviews';
    expect(pageTitle(title, SITE)).toBe(title);
  });

  it('returns the title unchanged when the site name is unknown', () => {
    expect(pageTitle('Anything', null)).toBe('Anything');
  });

  it('returns undefined for a missing title', () => {
    expect(pageTitle(null, SITE)).toBeUndefined();
  });
});
