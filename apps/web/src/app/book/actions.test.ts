import { beforeEach, describe, expect, it, vi } from 'vitest';

const checkBotId = vi.fn();
const send = vi.fn();

vi.mock('botid/server', () => ({ checkBotId: () => checkBotId() }));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: (payload: unknown) => send(payload) };
  },
}));
vi.mock('@/lib/sanity/queries/global', () => ({
  getSiteSettings: vi.fn().mockResolvedValue({ contactEmail: 'owner@example.com' }),
}));

const { submitLead } = await import('./actions');

const LEAD = {
  name: 'Sam Jones',
  email: 'sam@example.com',
  phone: '760-555-1234',
  zip: '92008',
  package: 'silver',
  honeypot: '',
};

describe('submitLead server action', () => {
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_EMAIL_DOMAIN', 'example.com');
    checkBotId.mockReset().mockResolvedValue({ isBot: false, isHuman: true, bypassed: false });
    send.mockReset().mockResolvedValue({ data: { id: 'e1' }, error: null });
  });

  it('emails a human lead to the site contact email', async () => {
    expect(await submitLead(LEAD)).toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'owner@example.com' }));
  });

  it('drops bot traffic without sending, and without telling the bot (#1, #7)', async () => {
    checkBotId.mockResolvedValue({ isBot: true, isHuman: false, bypassed: false });
    expect(await submitLead(LEAD)).toEqual({ ok: true });
    expect(send).not.toHaveBeenCalled();
  });

  it('gives spam and invalid input the same generic response (#7)', async () => {
    expect(await submitLead({ ...LEAD, honeypot: 'filled' })).toEqual({ ok: true });
    expect(await submitLead({ ...LEAD, phone: 'nope' })).toEqual({ ok: true });
    expect(await submitLead(null)).toEqual({ ok: true });
    expect(send).not.toHaveBeenCalled();
  });

  it('reports only retryable failures, with no internal reason (#3, #7)', async () => {
    send.mockResolvedValue({ data: null, error: { message: 'boom' } });
    expect(await submitLead(LEAD)).toEqual({ ok: false });

    vi.stubEnv('RESEND_API_KEY', '');
    expect(await submitLead(LEAD)).toEqual({ ok: false });
  });
});
