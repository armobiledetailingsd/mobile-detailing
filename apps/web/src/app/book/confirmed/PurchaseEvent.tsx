'use client';

import { useEffect } from 'react';
import { trackEvent } from '@/lib/analytics/events';
import type { PaidDeposit } from '@/lib/booking/deposit';

const STORAGE_PREFIX = 'purchase-tracked:';

// Fires the GA4 purchase event once per deposit. localStorage (not a ref)
// guards it, so reloading or reopening the confirmation page doesn't count
// the same payment twice.
export function PurchaseEvent({ transactionId, value, currency }: PaidDeposit) {
  useEffect(() => {
    const key = `${STORAGE_PREFIX}${transactionId}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      // Storage unavailable (private browsing): a possible double count on
      // reload is better than losing the conversion.
    }
    trackEvent('purchase', { transaction_id: transactionId, value, currency });
  }, [transactionId, value, currency]);

  return null;
}
