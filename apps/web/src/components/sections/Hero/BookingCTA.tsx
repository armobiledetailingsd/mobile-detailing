'use client';

import { useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { TrackedLink } from '@/components/atoms/TrackedLink';
import { isServiceableZip } from '@/lib/booking/packages';
import { trackEvent } from '@/lib/analytics/events';

type BookingCTAProps = {
  // E.164, used for the text-us fallback when a ZIP isn't covered.
  phoneNumber: string;
};

export function BookingCTA({ phoneNumber }: BookingCTAProps) {
  const [zip, setZip] = useState('');
  const [checkedZip, setCheckedZip] = useState<string | null>(null);
  const [serviceable, setServiceable] = useState<boolean | null>(null);

  function checkZip() {
    const clean = zip.trim().slice(0, 5);
    const isServiceable = isServiceableZip(clean);
    setCheckedZip(clean);
    setServiceable(isServiceable);
    trackEvent('check_service_area', { serviceable: isServiceable });
  }

  return (
    <div className="bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-panel py-8 px-7 backdrop-blur-[8px]">
      <h2 className="m-0 mb-5 font-sans font-semibold text-[22px] text-platinum">
        Do we cover your area?
      </h2>

      <div className="flex gap-2 mb-4">
        <input
          id="hero-zip"
          name="zip"
          type="text"
          inputMode="numeric"
          maxLength={5}
          placeholder="ZIP code"
          value={zip}
          onChange={(e) => {
            setZip(e.target.value);
            setCheckedZip(null);
            setServiceable(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && checkZip()}
          className="flex-1 h-12 px-[14px] font-sans text-[15px] rounded-input text-platinum focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-d)] focus-visible:border-[var(--color-accent-d)]"
          style={{
            background: 'rgba(255,255,255,0.07)',
            border: '1.5px solid rgba(255,255,255,0.15)',
          }}
          aria-label="Enter your ZIP code"
        />
        <Button variant="metal" size="md" onClick={checkZip}>Check</Button>
      </div>

      {checkedZip !== null && serviceable !== null && (
        <div
          role="status"
          className="p-[12px_14px] rounded-input flex items-start gap-2 mb-4"
          style={{
            background: serviceable ? 'rgba(18,183,106,0.12)' : 'rgba(255,255,255,0.06)',
            border: `1px solid ${serviceable ? 'rgba(18,183,106,0.25)' : 'rgba(255,255,255,0.15)'}`,
          }}
        >
          <Icon
            name={serviceable ? 'check-circle' : 'map-pin'}
            size={16}
            className={serviceable ? 'text-success shrink-0 mt-[2px]' : 'text-steel shrink-0 mt-[2px]'}
          />
          <span className={`text-[14px] ${serviceable ? 'text-success' : 'text-silver'}`}>
            {serviceable ? (
              'Great news, we service your area!'
            ) : (
              <>
                That ZIP is outside our usual area, but we may still be able to come out.{' '}
                <TrackedLink
                  href={`sms:${phoneNumber}`}
                  event="click_to_text"
                  eventParams={{ location: 'hero_zip_fallback' }}
                  className="underline text-platinum font-semibold"
                >
                  Text us
                </TrackedLink>{' '}
                and we&apos;ll let you know.
              </>
            )}
          </span>
        </div>
      )}

      {serviceable && checkedZip && (
        <Button
          href={`/book?zip=${checkedZip}`}
          variant="metal"
          size="lg"
          fullWidth
          iconRight="arrow-right"
        >
          Book your detail
        </Button>
      )}

      <div className="mt-5 flex flex-col gap-[10px]">
        {[
          { icon: 'map-pin' as const, text: 'We come to you — home, office, anywhere' },
          { icon: 'check-circle' as const, text: 'A small deposit secures your appointment' },
          { icon: 'clock' as const, text: 'Same-day appointments available' },
        ].map((item) => (
          <div key={item.text} className="flex items-center gap-[10px]">
            <Icon name={item.icon} size={14} className="text-steel shrink-0" />
            <span className="text-[13px] text-steel">{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
