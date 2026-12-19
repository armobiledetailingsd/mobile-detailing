import { describe, expect, it, vi } from 'vitest';
import { buildLeadEmail, sendLead, validateLead, type LeadInput } from './lead';

const INPUT: LeadInput = {
  name: 'Sam Jones',
  email: 'sam@example.com',
  phone: '(760) 555-1234',
  zip: '92008',
  package: 'silver',
  company: '',
};

const NOW = new Date('2026-12-19T17:30:00Z');

describe('validateLead', () => {
  it('normalizes a valid lead', () => {
    const result = validateLead(INPUT);
    expect(result).toEqual({
      ok: true,
      lead: {
        name: 'Sam Jones',
        email: 'sam@example.com',
        phone: '+17605551234',
        zip: '92008',
        package: 'silver',
        serviceable: true,
      },
    });
  });

  it('flags an uncovered ZIP instead of rejecting it, since those leads are still worth a text', () => {
    const result = validateLead({ ...INPUT, zip: '90210' });
    expect(result.ok && result.lead.serviceable).toBe(false);
  });

  it('rejects a bad email, phone, ZIP or package', () => {
    expect(validateLead({ ...INPUT, email: 'nope' })).toEqual({ ok: false, reason: 'invalid_email' });
    expect(validateLead({ ...INPUT, phone: '555-1234' })).toEqual({ ok: false, reason: 'invalid_phone' });
    expect(validateLead({ ...INPUT, zip: '920' })).toEqual({ ok: false, reason: 'invalid_zip' });
    expect(validateLead({ ...INPUT, package: 'platinum' })).toEqual({ ok: false, reason: 'invalid_package' });
  });

  it('treats a filled honeypot field as spam', () => {
    expect(validateLead({ ...INPUT, company: 'Acme SEO' })).toEqual({ ok: false, reason: 'spam' });
  });

  it('trims and caps free-text fields', () => {
    const result = validateLead({ ...INPUT, name: `  ${'x'.repeat(500)}  ` });
    expect(result.ok && result.lead.name.length).toBe(100);
  });
});

describe('buildLeadEmail', () => {
  it('puts the details needed to follow up in the subject and body', () => {
    const result = validateLead(INPUT);
    if (!result.ok) throw new Error('expected valid lead');
    const { subject, text } = buildLeadEmail(result.lead, NOW);

    expect(subject).toBe('New lead: Sam Jones, Silver, 92008');
    expect(text).toContain('Phone: (760) 555-1234');
    expect(text).toContain('Email: sam@example.com');
    expect(text).toContain('Package: Silver (Sedan $220 / Truck or SUV $269.99)');
    expect(text).toContain('ZIP: 92008 (in service area)');
    expect(text).toContain('Dec 19, 2026');
  });

  it('marks uncovered ZIPs in the subject so they stand out', () => {
    const result = validateLead({ ...INPUT, zip: '90210' });
    if (!result.ok) throw new Error('expected valid lead');
    const { subject, text } = buildLeadEmail(result.lead, NOW);
    expect(subject).toBe('New lead (outside area): Sam Jones, Silver, 90210');
    expect(text).toContain('ZIP: 90210 (outside usual area)');
  });
});

describe('sendLead', () => {
  const config = { to: 'owner@example.com', from: 'Leads <leads@example.com>' };

  it('emails a valid lead to the owner with reply-to set to the customer', async () => {
    const send = vi.fn().mockResolvedValue({ data: { id: 'email_1' }, error: null });
    const result = await sendLead(INPUT, { ...config, send, now: NOW });

    expect(result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        from: 'Leads <leads@example.com>',
        replyTo: 'sam@example.com',
        subject: 'New lead: Sam Jones, Silver, 92008',
      }),
    );
  });

  it('does not send invalid or spam leads', async () => {
    const send = vi.fn();
    expect(await sendLead({ ...INPUT, company: 'bot' }, { ...config, send })).toEqual({
      ok: false,
      reason: 'spam',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('reports a provider error instead of throwing', async () => {
    const send = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    expect(await sendLead(INPUT, { ...config, send })).toEqual({ ok: false, reason: 'send_failed' });
  });

  it('reports a network failure instead of throwing', async () => {
    const send = vi.fn().mockRejectedValue(new Error('network down'));
    expect(await sendLead(INPUT, { ...config, send })).toEqual({ ok: false, reason: 'send_failed' });
  });
});
