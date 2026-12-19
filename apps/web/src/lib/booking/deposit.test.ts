import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPaidDeposit, isCheckoutSessionId } from './deposit';

const retrieve = vi.fn();
vi.mock('stripe', () => ({
  default: class {
    checkout = { sessions: { retrieve: (id: string) => retrieve(id) } };
  },
}));

const SESSION_ID = 'cs_live_a1B2c3D4e5F6g7H8';

describe('isCheckoutSessionId', () => {
  it('accepts Stripe checkout session IDs', () => {
    expect(isCheckoutSessionId(SESSION_ID)).toBe(true);
    expect(isCheckoutSessionId('cs_test_a1B2c3D4e5F6g7H8')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isCheckoutSessionId(undefined)).toBe(false);
    expect(isCheckoutSessionId(['cs_live_a1B2c3D4e5F6g7H8'])).toBe(false);
    expect(isCheckoutSessionId('{CHECKOUT_SESSION_ID}')).toBe(false);
    expect(isCheckoutSessionId('cs_live_../../v1/customers')).toBe(false);
  });
});

describe('getPaidDeposit', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_123');
    retrieve.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns the deposit for a paid session', async () => {
    retrieve.mockResolvedValue({
      id: SESSION_ID,
      payment_status: 'paid',
      amount_total: 2500,
      currency: 'usd',
    });
    await expect(getPaidDeposit(SESSION_ID)).resolves.toEqual({
      transactionId: SESSION_ID,
      value: 25,
      currency: 'USD',
    });
  });

  it('returns null for an unpaid session', async () => {
    retrieve.mockResolvedValue({
      id: SESSION_ID,
      payment_status: 'unpaid',
      amount_total: 2500,
      currency: 'usd',
    });
    await expect(getPaidDeposit(SESSION_ID)).resolves.toBeNull();
  });

  it('returns null without calling Stripe for a malformed ID', async () => {
    await expect(getPaidDeposit('not-a-session')).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it('returns null when Stripe rejects the lookup', async () => {
    retrieve.mockRejectedValue(new Error('No such checkout.session'));
    await expect(getPaidDeposit(SESSION_ID)).resolves.toBeNull();
  });

  it('returns null when the secret key is not configured', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    await expect(getPaidDeposit(SESSION_ID)).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });
});
