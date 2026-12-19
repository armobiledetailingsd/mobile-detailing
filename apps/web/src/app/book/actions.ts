'use server';

import { Resend } from 'resend';
import { getSiteSettings } from '@/lib/sanity/queries/global';
import { sendLead, type LeadInput } from '@/lib/leads/lead';

// Used when Site Settings has no contact email.
const FALLBACK_LEAD_EMAIL = 'armobiledetailingsd@gmail.com';

// Emails the owner as soon as someone submits the booking contact step, so
// visitors who drop off before picking a time can still be followed up.
// RESEND_API_KEY and RESEND_EMAIL_DOMAIN come from the Vercel Resend
// integration (Marketplace), set for all environments.
export async function submitLead(input: LeadInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const domain = process.env.RESEND_EMAIL_DOMAIN;
  if (!apiKey || !domain) {
    console.error('submitLead: RESEND_API_KEY or RESEND_EMAIL_DOMAIN is not set');
    return { ok: false as const, reason: 'not_configured' as const };
  }

  const settings = await getSiteSettings();
  const resend = new Resend(apiKey);

  return sendLead(input, {
    send: (payload) => resend.emails.send(payload),
    to: settings?.contactEmail || FALLBACK_LEAD_EMAIL,
    from: `AR Mobile Detailing Leads <leads@${domain}>`,
  });
}
