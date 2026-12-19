import Stripe from 'stripe';

export type PaidDeposit = {
  transactionId: string;
  value: number;
  currency: string;
};

// Stripe substitutes {CHECKOUT_SESSION_ID} into the Payment Link's redirect
// URL. Anything not shaped like a session ID never reaches the Stripe API.
export function isCheckoutSessionId(value: unknown): value is string {
  return typeof value === 'string' && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(value);
}

// Returns the deposit only when Stripe confirms it was paid, so the
// confirmation page can't report a purchase for a made-up or unpaid session.
export async function getPaidDeposit(sessionId: unknown): Promise<PaidDeposit | null> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !isCheckoutSessionId(sessionId)) return null;

  try {
    const session = await new Stripe(secretKey).checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid' || session.amount_total == null || !session.currency) {
      return null;
    }
    return {
      transactionId: session.id,
      // Deposits are charged in USD, a two-decimal currency.
      value: session.amount_total / 100,
      currency: session.currency.toUpperCase(),
    };
  } catch (error) {
    console.error('getPaidDeposit: could not retrieve checkout session', error);
    return null;
  }
}
