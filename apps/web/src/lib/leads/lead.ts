import { normalizeUsPhone } from '@/lib/booking/contact';
import { PACKAGES, isServiceableZip, type PackageSlug } from '@/lib/booking/packages';
import { isValidEmail } from '@/lib/booking/urls';

// What the booking form posts. `honeypot` is hidden from people but naive
// bots fill every field, so a non-empty value means spam. Its form field has
// a meaningless name so browser autofill never fills it for real visitors.
export type LeadInput = {
  name: string;
  email: string;
  phone: string;
  zip: string;
  package: string;
  honeypot?: string;
};

export type Lead = {
  name: string;
  email: string;
  phone: string; // E.164
  zip: string;
  package: PackageSlug;
  serviceable: boolean;
};

export type LeadRejection =
  | 'invalid_payload'
  | 'spam'
  | 'invalid_email'
  | 'invalid_phone'
  | 'invalid_zip'
  | 'invalid_package';

const MAX_NAME = 100;
const MAX_EMAIL = 254;

// Control characters (incl. CR/LF/tab) are replaced so a name can't break
// the email's subject line or fake extra lines in the body.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]+/g;
// Real names don't contain links; this stops phishing text riding along in
// a trusted "New lead" email.
const LINK_PATTERN = /https?:\/\/|www\.|\b[a-z0-9-]+\.[a-z]{2,}\//i;

function cleanName(raw: unknown): string {
  return String(raw ?? '')
    .replace(CONTROL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

// Server-side re-validation: the form validates too, but this runs behind a
// public server action, so nothing from the client is trusted as-is,
// including the payload's shape.
export function validateLead(
  raw: unknown,
): { ok: true; lead: Lead } | { ok: false; reason: LeadRejection } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'invalid_payload' };
  const input = raw as Partial<Record<keyof LeadInput, unknown>>;

  if (String(input.honeypot ?? '').trim() !== '') return { ok: false, reason: 'spam' };

  const name = cleanName(input.name);
  if (LINK_PATTERN.test(name)) return { ok: false, reason: 'spam' };

  const email = String(input.email ?? '').trim().slice(0, MAX_EMAIL);
  if (!isValidEmail(email)) return { ok: false, reason: 'invalid_email' };

  const phone = normalizeUsPhone(String(input.phone ?? ''));
  if (!phone) return { ok: false, reason: 'invalid_phone' };

  const zip = String(input.zip ?? '').trim();
  if (!/^\d{5}$/.test(zip)) return { ok: false, reason: 'invalid_zip' };

  const pkg = PACKAGES.find((p) => p.slug === input.package);
  if (!pkg) return { ok: false, reason: 'invalid_package' };

  return {
    ok: true,
    lead: {
      name,
      email,
      phone,
      zip,
      package: pkg.slug,
      serviceable: isServiceableZip(zip),
    },
  };
}

function formatPhone(e164: string): string {
  const d = e164.replace(/^\+1/, '');
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export function buildLeadEmail(lead: Lead, now: Date): { subject: string; text: string } {
  const pkg = PACKAGES.find((p) => p.slug === lead.package)!;
  const name = lead.name || 'Unnamed lead';
  const when = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Los_Angeles',
  }).format(now);

  const subject = `New lead${lead.serviceable ? '' : ' (outside area)'}: ${name}, ${pkg.name}, ${lead.zip}`;
  const text = [
    `${name} started booking on armobiledetailingsd.com.`,
    '',
    `Phone: ${formatPhone(lead.phone)}`,
    `Email: ${lead.email}`,
    `Package: ${pkg.name} (Sedan $${pkg.priceSedan} / Truck or SUV $${pkg.priceTruckSuv})`,
    `ZIP: ${lead.zip} (${lead.serviceable ? 'in service area' : 'outside usual area'})`,
    `Submitted: ${when} (Pacific)`,
    '',
    lead.serviceable
      ? 'They were sent to the Calendly step next. If no booking shows up in Calendly soon, text them.'
      : "Their ZIP isn't in the booking list, so they couldn't book online. Text them if you can make the trip.",
    '',
    'Reply to this email to answer them directly.',
  ].join('\n');

  return { subject, text };
}

type SendFn = (payload: {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
}) => Promise<{ data: unknown; error: unknown }>;

export async function sendLead(
  input: unknown,
  deps: { send: SendFn; to: string; from: string; now?: Date },
): Promise<{ ok: true } | { ok: false; reason: LeadRejection | 'send_failed' }> {
  const result = validateLead(input);
  if (!result.ok) return result;

  const { subject, text } = buildLeadEmail(result.lead, deps.now ?? new Date());
  try {
    const { error } = await deps.send({
      from: deps.from,
      to: deps.to,
      replyTo: result.lead.email,
      subject,
      text,
    });
    if (error) {
      console.error('Lead email failed', error);
      return { ok: false, reason: 'send_failed' };
    }
    return { ok: true };
  } catch (error) {
    console.error('Lead email threw', error);
    return { ok: false, reason: 'send_failed' };
  }
}
