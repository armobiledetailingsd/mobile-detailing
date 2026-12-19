'use client';

import { Button } from '@/components/atoms/Button';
import { PACKAGES } from '@/lib/booking/packages';
import { trackEvent } from '@/lib/analytics/events';

const STARTING_PRICE = Math.min(...PACKAGES.map((p) => p.priceSedan));

export function BlogBookingCta() {
  return (
    <aside
      aria-labelledby="blog-booking-cta-heading"
      className="mt-12 rounded-panel bg-ink1 px-7 py-9 text-center"
    >
      <h2
        id="blog-booking-cta-heading"
        className="m-0 mb-3 font-sans font-semibold text-[clamp(22px,4vw,28px)] tracking-[-0.02em] text-platinum"
      >
        Rather have a pro handle it?
      </h2>
      <p className="m-0 mx-auto mb-6 max-w-[460px] text-[16px] leading-[1.6] text-silver">
        AR Mobile Detailing comes to your home or office across North County San Diego. Packages
        start at ${STARTING_PRICE}.
      </p>
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button
          href="/book"
          variant="metal"
          size="lg"
          iconRight="arrow-right"
          onClick={() => trackEvent('click_book', { location: 'blog_post' })}
        >
          Book your detail
        </Button>
        <Button
          href="/#services"
          variant="outline"
          size="lg"
          style={{ color: 'var(--color-silver)', borderColor: 'rgba(255,255,255,0.2)' }}
        >
          View packages
        </Button>
      </div>
    </aside>
  );
}
