import { describe, expect, it } from 'vitest';
import { normalizeUsPhone, parseZipParam } from './contact';

describe('normalizeUsPhone', () => {
  it('normalizes common US formats to E.164', () => {
    expect(normalizeUsPhone('(760) 555-1234')).toBe('+17605551234');
    expect(normalizeUsPhone('760-555-1234')).toBe('+17605551234');
    expect(normalizeUsPhone('760.555.1234')).toBe('+17605551234');
    expect(normalizeUsPhone('7605551234')).toBe('+17605551234');
    expect(normalizeUsPhone('+1 760 555 1234')).toBe('+17605551234');
    expect(normalizeUsPhone('1-760-555-1234')).toBe('+17605551234');
  });

  it('rejects numbers that are not 10 digits (after an optional leading 1)', () => {
    expect(normalizeUsPhone('')).toBeNull();
    expect(normalizeUsPhone('555-1234')).toBeNull();
    expect(normalizeUsPhone('760555123')).toBeNull();
    expect(normalizeUsPhone('27605551234')).toBeNull();
    expect(normalizeUsPhone('760555123456')).toBeNull();
  });

  it('rejects area codes and exchanges that start with 0 or 1', () => {
    expect(normalizeUsPhone('060-555-1234')).toBeNull();
    expect(normalizeUsPhone('160-555-1234')).toBeNull();
    expect(normalizeUsPhone('760-055-1234')).toBeNull();
  });
});

describe('parseZipParam', () => {
  it('accepts a five-digit ZIP', () => {
    expect(parseZipParam('92008')).toBe('92008');
    expect(parseZipParam(' 92008 ')).toBe('92008');
  });

  it('rejects anything else', () => {
    expect(parseZipParam(undefined)).toBeUndefined();
    expect(parseZipParam('')).toBeUndefined();
    expect(parseZipParam('9200')).toBeUndefined();
    expect(parseZipParam('92008-1234')).toBeUndefined();
    expect(parseZipParam('abcde')).toBeUndefined();
    expect(parseZipParam(['92008', '92009'])).toBeUndefined();
  });
});
