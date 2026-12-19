import type { Metadata } from 'next';
import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { TrackedLink } from '@/components/atoms/TrackedLink';
import { DEFAULT_PHONE_E164 } from '@/lib/booking/contact';
import { getPaidDeposit } from '@/lib/booking/deposit';
import { getSiteSettings } from '@/lib/sanity/queries/global';
import { PurchaseEvent } from './PurchaseEvent';

export const metadata: Metadata = {
  title: 'Booking Confirmed',
  robots: { index: false, follow: false },
};

type ConfirmedPageProps = {
  searchParams: Promise<{ session_id?: string | string[] }>;
};

export default async function BookingConfirmedPage({ searchParams }: ConfirmedPageProps) {
  const [{ session_id: sessionId }, settings] = await Promise.all([
    searchParams,
    getSiteSettings(),
  ]);
  const deposit = await getPaidDeposit(sessionId);
  const phone = settings?.phoneNumber || DEFAULT_PHONE_E164;

  return (
    <section
      aria-labelledby="confirmed-heading"
      className="flex min-h-[70vh] items-center bg-ink1 px-6 py-24 text-center"
    >
      <div className="mx-auto max-w-[560px]">
        {deposit && <PurchaseEvent {...deposit} />}
        <div className="mx-auto mb-7 flex size-16 items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.06)]">
          <Icon
            name={deposit ? 'check-circle' : 'clock'}
            size={28}
            className={deposit ? 'text-success' : 'text-silver'}
          />
        </div>
        <h1
          id="confirmed-heading"
          className="m-0 mb-4 font-sans font-bold text-[clamp(30px,5vw,44px)] leading-[1.05] tracking-[-0.03em] text-platinum"
        >
          {deposit ? 'Deposit received. You’re all set.' : 'Thanks for booking.'}
        </h1>
        <p className="m-0 mb-9 text-[17px] leading-[1.6] text-steel">
          {deposit
            ? 'Your appointment is confirmed. Check your email for the appointment details. We’ll see you at your place.'
            : 'We couldn’t confirm a deposit from this page. If you just paid, your payment may still be processing. Text us and we’ll confirm it for you.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button href="/" variant="metal" size="lg">
            Back to home
          </Button>
          <TrackedLink
            href={`sms:${phone}`}
            event="click_to_text"
            eventParams={{ location: 'booking_confirmed' }}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-btn border-[1.5px] border-[rgba(255,255,255,0.18)] px-7 font-sans text-base font-semibold leading-none text-silver no-underline"
          >
            <Icon name="message" size={20} />
            Text us
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
