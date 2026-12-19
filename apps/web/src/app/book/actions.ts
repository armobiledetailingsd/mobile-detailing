'use server';

import { checkBotId } from 'botid/server';
import { Resend } from 'resend';
import { getSiteSettings } from '@/lib/sanity/queries/global';
import { sendLead } from '@/lib/leads/lead';

// Used when Site Settings has no contact email.
const FALLBACK_LEAD_EMAIL = 'armobiledetailingsd@gmail.com';

// `ok: false` means "not delivered, worth retrying" and nothing more. Bots,
// spam and invalid input all get `ok: true` so a caller can't learn which
// check stopped it; the real reason goes to the server log only.
export type SubmitLeadResult = { ok: boolean };

// Emails the owner as soon as someone submits the booking contact step, so
// visitors who drop off before picking a time can still be followed up.
// RESEND_API_KEY and RESEND_EMAIL_DOMAIN come from the Vercel Resend
// integration (Marketplace), set for all environments.
//
// This is a public endpoint, so BotID (declared for POST /book in
// instrumentation-client.ts) screens out scripted calls before any email is
// sent. That protects the owner's inbox and the Resend sending quota.
export async function submitLead(input: unknown): Promise<SubmitLeadResult> {
  const { isBot } = await checkBotId();
  if (isBot) {
    console.warn('submitLead: blocked by BotID');
    return { ok: true };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const domain = process.env.RESEND_EMAIL_DOMAIN;
  if (!apiKey || !domain) {
    console.error('submitLead: RESEND_API_KEY or RESEND_EMAIL_DOMAIN is not set');
    return { ok: false };
  }

  const settings = await getSiteSettings();
  const resend = new Resend(apiKey);

  const result = await sendLead(input, {
    send: (payload) => resend.emails.send(payload),
    to: settings?.contactEmail || FALLBACK_LEAD_EMAIL,
    from: `AR Mobile Detailing Leads <leads@${domain}>`,
  });

  if (result.ok) return { ok: true };
  if (result.reason === 'send_failed') return { ok: false };
  console.warn('submitLead: rejected', result.reason);
  return { ok: true };
}
