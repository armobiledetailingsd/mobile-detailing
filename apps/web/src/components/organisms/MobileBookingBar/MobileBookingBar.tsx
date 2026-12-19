'use client';

import { usePathname } from 'next/navigation';
import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { TrackedLink } from '@/components/atoms/TrackedLink';
import { DEFAULT_PHONE_E164 } from '@/lib/booking/contact';
import { trackEvent } from '@/lib/analytics/events';

type MobileBookingBarProps = {
  phoneNumber?: string | null;
};

const ICON_LINK_CLASSES =
  'flex size-12 shrink-0 items-center justify-center rounded-btn border border-[rgba(255,255,255,0.18)] text-platinum';

export function MobileBookingBar({ phoneNumber }: MobileBookingBarProps) {
  const pathname = usePathname();
  // The booking flow has its own primary action; a second Book button there
  // would compete with "Continue" and "Pay your deposit".
  if (pathname.startsWith('/book')) return null;

  const phone = phoneNumber || DEFAULT_PHONE_E164;

  return (
    <>
      {/* Reserves the bar's height so it never covers the end of the footer. */}
      <div aria-hidden="true" className="h-[76px] bg-ink1 lg:hidden" />
      <nav
        aria-label="Quick booking"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-[rgba(12,14,16,.94)] backdrop-blur-[14px] border-t border-[rgba(255,255,255,0.09)] lg:hidden"
      >
        <Button
          href="/book"
          variant="metal"
          size="md"
          fullWidth
          iconRight="arrow-right"
          onClick={() => trackEvent('click_book', { location: 'mobile_bar' })}
        >
          Book your detail
        </Button>
        <TrackedLink
          href={`tel:${phone}`}
          event="click_to_call"
          eventParams={{ location: 'mobile_bar' }}
          aria-label="Call us"
          className={ICON_LINK_CLASSES}
        >
          <Icon name="phone" size={20} />
        </TrackedLink>
        <TrackedLink
          href={`sms:${phone}`}
          event="click_to_text"
          eventParams={{ location: 'mobile_bar' }}
          aria-label="Text us"
          className={ICON_LINK_CLASSES}
        >
          <Icon name="message" size={20} />
        </TrackedLink>
      </nav>
    </>
  );
}
