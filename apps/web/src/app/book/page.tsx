import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/sections/BookingFlow';
import type { DepositCalloutProps } from '@/components/sections/DepositCallout/DepositCallout';
import { resolvePackageSlug } from '@/lib/booking/packages';
import { DEFAULT_PHONE_E164, parseZipParam } from '@/lib/booking/contact';
import { getSiteSettings } from '@/lib/sanity/queries/global';
import { getHomepage } from '@/lib/sanity/queries/page';

export const metadata: Metadata = {
  title: 'Book Your Detail',
  description:
    'Pick a package, check your ZIP, choose a time, and reserve your mobile detail with a deposit.',
  alternates: { canonical: '/book' },
};

type BookPageProps = {
  searchParams: Promise<{ package?: string; zip?: string | string[] }>;
};

export default async function BookPage({ searchParams }: BookPageProps) {
  const [settings, params, homepage] = await Promise.all([
    getSiteSettings(),
    searchParams,
    // The deposit copy is a nice-to-have; booking must still work without it.
    getHomepage().catch(() => null),
  ]);

  if (
    !settings?.stripeDepositLink ||
    (!settings?.calendlyUrlBronze && !settings?.calendlyUrlSilver && !settings?.calendlyUrlGold)
  ) {
    notFound();
  }

  // Invalid or missing ?package= values fall back to the in-flow picker.
  const initialPackage = resolvePackageSlug(params.package) ?? undefined;
  const initialZip = parseZipParam(params.zip);
  // The deposit amount is edited once, in the homepage deposit callout.
  const deposit = homepage?.sections?.find(
    (s): s is DepositCalloutProps => s._type === 'depositCallout',
  );
  const depositAmount = deposit?.depositAmount?.trim() || undefined;
  const depositNote = deposit?.depositNote?.trim() || undefined;

  return (
    <main className="min-h-screen bg-ink1 px-6 py-16">
      <div className="mx-auto w-full max-w-[560px]">
        <h1 className="m-0 mb-2 font-sans font-bold text-[clamp(28px,4vw,40px)] tracking-[-0.03em] text-platinum">
          Book your detail
        </h1>
        <p className="m-0 mb-8 text-[16px] text-steel">
          Pick your package, tell us where to find you, and choose a time.{' '}
          {depositAmount ? (
            <>
              A <span className="text-platinum">{depositAmount} deposit</span> locks it in.
              {depositNote && ` ${depositNote}`}
            </>
          ) : (
            'A small deposit locks it in.'
          )}
        </p>
        <BookingFlow
          calendlyUrls={{
            bronze: settings.calendlyUrlBronze ?? undefined,
            silver: settings.calendlyUrlSilver ?? undefined,
            gold: settings.calendlyUrlGold ?? undefined,
          }}
          stripeDepositLink={settings.stripeDepositLink}
          depositAmount={depositAmount}
          textPhoneNumber={settings.phoneNumber || DEFAULT_PHONE_E164}
          initialPackage={initialPackage}
          initialZip={initialZip}
        />
      </div>
    </main>
  );
}
