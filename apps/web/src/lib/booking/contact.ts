// Fallback for when Site Settings has no phone number. Matches the
// FALLBACK_PHONE_* constants in SiteHeader/SiteFooter.
export const DEFAULT_PHONE_E164 = '+14429991980';

// Returns the number in E.164 (+1XXXXXXXXXX) or null if it isn't a plausible
// US number. Accepts any punctuation and an optional leading 1. Area codes
// and exchanges can't start with 0 or 1 (NANP), which catches most typos.
export function normalizeUsPhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return null;
  return `+1${digits}`;
}

// Validates a ?zip= search param (from the hero ZIP check) before it's used
// to prefill the booking form.
export function parseZipParam(value: string | string[] | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const zip = value.trim();
  return /^\d{5}$/.test(zip) ? zip : undefined;
}
