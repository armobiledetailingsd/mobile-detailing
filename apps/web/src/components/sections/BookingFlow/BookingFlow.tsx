'use client';

import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { PACKAGES, isServiceableZip, type PackageSlug } from '@/lib/booking/packages';
import { buildCalendlyUrl, buildStripeUrl, isTrustedCalendlyUrl, isValidEmail } from '@/lib/booking/urls';
import { normalizeUsPhone } from '@/lib/booking/contact';
import { trackEvent } from '@/lib/analytics/events';
import { TrackedLink } from '@/components/atoms/TrackedLink';
import { submitLead } from '@/app/book/actions';

type Step = 'package' | 'contact' | 'schedule' | 'pay';

type BookingFlowProps = {
  calendlyUrls: Partial<Record<PackageSlug, string>>;
  stripeDepositLink: string;
  // Display string from the homepage deposit callout, e.g. "$25". Optional so
  // the flow still works if that section is removed.
  depositAmount?: string;
  // E.164, used for the text-us fallback when a ZIP isn't covered.
  textPhoneNumber: string;
  initialPackage?: PackageSlug;
  // Carried over from the hero ZIP check (/book?zip=) so it isn't asked twice.
  initialZip?: string;
};

// "schedule" and "pay" share a display number: picking a time and paying the
// deposit read as one step to the user, even though pay is kept as a
// separate internal state (see the mobile-Safari redirect guard below).
const BASE_STEP_NUMBER: Record<Step, number> = { package: 1, contact: 2, schedule: 3, pay: 3 };
const BASE_TOTAL_STEPS = 3;

// Resuming an in-progress booking (accidental reload, tab switch, backgrounding
// on mobile) is fine; resuming one from days ago against a stale package/price
// isn't, so restored state older than this is discarded.
const STORAGE_KEY = 'booking-flow-state';
const STORAGE_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const PERSIST_DEBOUNCE_MS = 300;
const REDIRECT_RESET_MS = 5000;
const VALID_STEPS: readonly Step[] = ['package', 'contact', 'schedule', 'pay'];

type PersistedState = {
  step: Step;
  selected: PackageSlug | null;
  name: string;
  email: string;
  phone: string;
  zip: string;
  savedAt: number;
};

function clearPersistedState() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Best-effort cleanup; storage may be unavailable (private browsing, sandboxed iframe).
  }
}

// Reads and validates saved progress. Returns null (rather than throwing) for
// any shape that can't be trusted: missing storage, unparsable JSON, an
// unrecognized step (stale schema), data older than the max age, or a
// package that doesn't match what this page load was asked to preselect.
function readPersistedState(initialPackage?: PackageSlug): PersistedState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as PersistedState;
    if (!VALID_STEPS.includes(saved.step)) {
      clearPersistedState();
      return null;
    }
    if (Date.now() - saved.savedAt > STORAGE_MAX_AGE_MS) {
      clearPersistedState();
      return null;
    }
    if (initialPackage && saved.selected !== initialPackage) return null;
    return saved;
  } catch {
    clearPersistedState();
    return null;
  }
}

const INPUT_CLASSES =
  'w-full h-12 px-[14px] font-sans text-[15px] rounded-input text-platinum focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-d)] focus-visible:border-[var(--color-accent-d)]';

const INPUT_STYLE = {
  background: 'rgba(255,255,255,0.07)',
  border: '1.5px solid rgba(255,255,255,0.15)',
} as const;

const CONTACT_FIELDS = ['name', 'email', 'phone', 'zip'] as const;
type ContactField = (typeof CONTACT_FIELDS)[number];
type ContactErrors = Partial<Record<ContactField, string>>;

function validateContact(values: Record<ContactField, string>): ContactErrors {
  const errors: ContactErrors = {};
  if (!values.name.trim()) errors.name = 'Please enter your name.';
  if (!isValidEmail(values.email.trim())) errors.email = 'Please enter a valid email address.';
  if (!normalizeUsPhone(values.phone)) {
    errors.phone = 'Please enter a valid phone number so we can reach you on the day.';
  }
  if (!/^\d{5}$/.test(values.zip.trim())) errors.zip = 'Please enter a 5-digit ZIP code.';
  return errors;
}

type ContactInputProps = {
  field: ContactField;
  label: string;
  error?: string;
  onValueChange: (value: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>;

function ContactInput({ field, label, error, onValueChange, ...inputProps }: ContactInputProps) {
  const errorId = `contact-${field}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-[13px] text-steel">
        {label}
        <input
          id={`contact-${field}`}
          name={field}
          onChange={(e) => onValueChange(e.target.value)}
          className={INPUT_CLASSES}
          style={INPUT_STYLE}
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
      </label>
      {error && (
        <p id={errorId} className="m-0 text-[13px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingFlow({
  calendlyUrls,
  stripeDepositLink,
  depositAmount,
  textPhoneNumber,
  initialPackage,
  initialZip,
}: BookingFlowProps) {
  const [step, setStep] = useState<Step>(initialPackage ? 'contact' : 'package');
  const [selected, setSelected] = useState<PackageSlug | null>(initialPackage ?? null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [zip, setZip] = useState(initialZip ?? '');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [isOutsideArea, setIsOutsideArea] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Saved progress is applied after hydration, not in the useState
  // initializers: the server can't see sessionStorage, so reading it during
  // the first render makes the client HTML differ from the server's. A layout
  // effect re-renders before paint, so the fresh flow never flashes.
  useLayoutEffect(() => {
    const saved = readPersistedState(initialPackage);
    if (!saved) return;
    setStep(saved.step);
    setSelected(saved.selected ?? initialPackage ?? null);
    setName(saved.name ?? '');
    setEmail(saved.email ?? '');
    setPhone(saved.phone ?? '');
    if (!initialZip && saved.zip) setZip(saved.zip);
    // Mount-only: the props are fixed for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hasTrackedScheduleRef = useRef(false);
  const persistTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Honeypot (see LeadInput.honeypot) and the contact (email + phone) last
  // emailed to the owner: corrections to name, ZIP or package don't re-send.
  const [honeypot, setHoneypot] = useState('');
  const lastLeadKeyRef = useRef<string | null>(null);
  const isPayingRef = useRef(false);
  const redirectResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedPackage = PACKAGES.find((p) => p.slug === selected) ?? null;
  const calendlyUrl = selected ? (calendlyUrls[selected] ?? '') : '';

  // initialPackage means the "package" step is skipped on entry (see the
  // useState initializer above), so every step number shifts down by one and
  // the visible total shrinks to match — until the "Change" affordance sends
  // her back to the package step, at which point the flow is genuinely the
  // full one and numbering should reflect that again.
  const packageStepVisitedRef = useRef(!initialPackage);
  if (step === 'package') packageStepVisitedRef.current = true;
  const stepOffset = initialPackage && !packageStepVisitedRef.current ? 1 : 0;
  const displayStep = BASE_STEP_NUMBER[step] - stepOffset;
  const totalSteps = BASE_TOTAL_STEPS - stepOffset;

  useEffect(() => {
    if (step !== 'schedule') return;
    hasTrackedScheduleRef.current = false;
    function onMessage(e: MessageEvent) {
      const fromCalendly =
        e.origin === 'https://calendly.com' || e.origin.endsWith('.calendly.com');
      if (fromCalendly && e.data?.event === 'calendly.event_scheduled') {
        // Calendly can dispatch this message more than once for a single
        // booking before the listener tears down; only count it once.
        if (!hasTrackedScheduleRef.current) {
          hasTrackedScheduleRef.current = true;
          trackEvent('schedule_appointment', { package: selected ?? 'unknown' });
        }
        setStep('pay');
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [step, selected]);

  // Persist progress as she moves through the flow, so a reload or the app
  // backgrounding on mobile doesn't silently drop her back to step 1.
  // Debounced so typing in the contact fields doesn't hit sessionStorage on
  // every keystroke, and wrapped in try/catch since writes can throw
  // (private browsing, sandboxed iframes, quota limits).
  useEffect(() => {
    if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current);
    persistTimeoutRef.current = setTimeout(() => {
      try {
        const state: PersistedState = { step, selected, name, email, phone, zip, savedAt: Date.now() };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Best-effort persistence; losing it just means no resume-on-reload.
      }
    }, PERSIST_DEBOUNCE_MS);
    return () => {
      if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current);
    };
  }, [step, selected, name, email, phone, zip]);

  useEffect(() => {
    return () => {
      if (redirectResetTimeoutRef.current) clearTimeout(redirectResetTimeoutRef.current);
    };
  }, []);

  // Fire-and-forget: a failed email must never block the visitor's booking.
  function notifyOwner() {
    const lead = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      zip: zip.trim().slice(0, 5),
      package: selected ?? '',
      honeypot,
    };
    const key = `${lead.email.toLowerCase()}|${normalizeUsPhone(lead.phone)}`;
    if (lastLeadKeyRef.current === key) return;
    lastLeadKeyRef.current = key;
    // Allow a retry on the next submit if this one wasn't delivered, whether
    // the server reported it (ok: false) or the request itself failed.
    const allowRetry = () => {
      if (lastLeadKeyRef.current === key) lastLeadKeyRef.current = null;
    };
    submitLead(lead)
      .then((result) => {
        if (!result?.ok) allowRetry();
      })
      .catch(allowRetry);
  }

  function clearFieldError(field: ContactField) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function submitContact() {
    const found = validateContact({ name, email, phone, zip });
    setErrors(found);
    setIsOutsideArea(false);
    const firstInvalid = CONTACT_FIELDS.find((field) => found[field]);
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLInputElement>(`#contact-${firstInvalid}`)?.focus();
      return;
    }
    // The contact details are well-formed, so this is a reachable lead:
    // notify the owner now, before the coverage check, because uncovered ZIPs
    // are worth a text too.
    notifyOwner();
    if (!isServiceableZip(zip.trim())) {
      setIsOutsideArea(true);
      return;
    }
    trackEvent('generate_lead', { package: selected ?? 'unknown' });
    setStep('schedule');
  }

  return (
    <div className="bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-panel py-8 px-7 backdrop-blur-[8px]">
      <p className="m-0 mb-[6px] text-[12px] font-semibold tracking-[0.12em] uppercase text-steel">
        Step {displayStep} of {totalSteps}
      </p>

      {step === 'package' && (
        <>
          <h2 className="m-0 mb-5 font-sans font-semibold text-[22px] text-platinum">
            Choose your package
          </h2>
          <div className="flex flex-col gap-3">
            {PACKAGES.map((pkg) => (
              <button
                key={pkg.slug}
                type="button"
                onClick={() => {
                  trackEvent('select_package', { package: pkg.slug });
                  setSelected(pkg.slug);
                  setStep('contact');
                }}
                className="w-full text-left p-[16px_18px] rounded-input cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-d)]"
                style={INPUT_STYLE}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-sans font-semibold text-[16px] text-platinum">
                    {pkg.name}
                  </span>
                  <span className="text-[13px] text-steel">{pkg.duration}</span>
                </span>
                <span className="mt-1 block text-[13px] text-steel">
                  Sedan ${pkg.priceSedan} · Truck or SUV ${pkg.priceTruckSuv}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 'contact' && (
        <>
          <h2 className="m-0 mb-2 font-sans font-semibold text-[22px] text-platinum">
            Tell us where to find you
          </h2>
          {selectedPackage && (
            <p className="m-0 mb-5 text-[13px] text-steel">
              Package: <span className="text-platinum">{selectedPackage.name}</span> (
              {selectedPackage.duration}) · Sedan ${selectedPackage.priceSedan} · Truck or SUV $
              {selectedPackage.priceTruckSuv}{' '}
              <button
                type="button"
                onClick={() => setStep('package')}
                className="underline text-platinum cursor-pointer bg-transparent border-0 p-0 text-[13px]"
              >
                Change
              </button>
            </p>
          )}
          <form
            ref={formRef}
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              submitContact();
            }}
          >
            {/* Honeypot: off-screen and skipped by keyboard and screen readers. */}
            <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
              {/* Meaningless name/label and an unrecognized autocomplete token, so
                  autofill and password managers never fill it for real people
                  (Chrome ignores autocomplete="off"). */}
              <label>
                Leave blank
                <input
                  type="text"
                  name="hp_x9"
                  tabIndex={-1}
                  autoComplete="hp-ignore"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>
            <ContactInput
              field="name"
              label="Name"
              type="text"
              autoComplete="name"
              value={name}
              error={errors.name}
              onValueChange={(value) => {
                setName(value);
                clearFieldError('name');
              }}
            />
            <ContactInput
              field="email"
              label="Email"
              type="text"
              inputMode="email"
              autoComplete="email"
              value={email}
              error={errors.email}
              onValueChange={(value) => {
                setEmail(value);
                clearFieldError('email');
              }}
            />
            <ContactInput
              field="phone"
              label="Phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(760) 555-1234"
              value={phone}
              error={errors.phone}
              onValueChange={(value) => {
                setPhone(value);
                clearFieldError('phone');
              }}
            />
            <ContactInput
              field="zip"
              label="ZIP code"
              type="text"
              inputMode="numeric"
              maxLength={5}
              autoComplete="postal-code"
              value={zip}
              error={errors.zip}
              onValueChange={(value) => {
                setZip(value);
                clearFieldError('zip');
                setIsOutsideArea(false);
              }}
            />

            {isOutsideArea && (
              <div
                role="alert"
                className="p-[12px_14px] rounded-input flex items-start gap-2"
                style={{
                  background: 'rgba(240,68,56,0.10)',
                  border: '1px solid rgba(240,68,56,0.25)',
                }}
              >
                <Icon name="x" size={16} className="text-error shrink-0 mt-[2px]" />
                <span className="text-[14px] text-error">
                  That ZIP is outside our usual area, but we may still be able to come out.{' '}
                  <TrackedLink
                    href={`sms:${textPhoneNumber}`}
                    event="click_to_text"
                    eventParams={{ location: 'booking_zip_fallback' }}
                    className="underline font-semibold text-platinum"
                  >
                    Text us
                  </TrackedLink>{' '}
                  and we&apos;ll let you know.
                </span>
              </div>
            )}

            <Button type="submit" variant="metal" size="lg" fullWidth iconRight="arrow-right">
              Continue
            </Button>
          </form>
        </>
      )}

      {step === 'schedule' &&
        (isTrustedCalendlyUrl(calendlyUrl) ? (
          <>
            <h2 className="m-0 mb-5 font-sans font-semibold text-[22px] text-platinum">
              Pick a time that works
            </h2>
            <iframe
              title="Pick a time"
              src={buildCalendlyUrl(
                calendlyUrl,
                { name: name.trim(), email: email.trim() },
                typeof window !== 'undefined' ? window.location.hostname : undefined,
              )}
              className="w-full rounded-input border-0"
              style={{ minHeight: 640, background: 'rgba(255,255,255,0.04)' }}
            />
            <p className="mt-3 mb-0 text-[13px] text-steel">
              Having trouble with the calendar?{' '}
              <a
                href={buildCalendlyUrl(calendlyUrl, { name: name.trim(), email: email.trim() })}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-platinum"
                // A booking made in the new tab never posts event_scheduled
                // back to this page, so this click is the only signal we get.
                onClick={() => trackEvent('open_calendly_direct', { package: selected ?? 'unknown' })}
              >
                Book directly on Calendly
              </a>{' '}
              in a new tab.
            </p>
            <p className="mt-2 mb-0 text-[13px] text-steel">
              Booked through Calendly directly?{' '}
              <a
                href={buildStripeUrl(stripeDepositLink, email.trim())}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-platinum"
                onClick={() =>
                  trackEvent('begin_checkout', {
                    package: selected ?? 'unknown',
                    value: selectedPackage?.priceSedan ?? 0,
                    currency: 'USD',
                    trigger: 'calendly_fallback_link',
                  })
                }
              >
                Pay your deposit here
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <h2 className="m-0 mb-3 font-sans font-semibold text-[22px] text-platinum">
              Scheduling is temporarily unavailable
            </h2>
            <p className="m-0 text-[15px] text-steel">
              We couldn&apos;t load the booking calendar for this package. Please contact us
              directly to pick a time.
            </p>
          </>
        ))}

      {step === 'pay' && (
        <>
          <h2 className="m-0 mb-3 font-sans font-semibold text-[22px] text-platinum">
            Time picked. Pay your {depositAmount ? `${depositAmount} ` : ''}deposit to lock it in.
          </h2>
          <p className="m-0 mb-5 text-[15px] text-steel">
            The deposit comes off your total and is refundable with 24 hours&apos; notice. Use the
            same email (<span className="text-platinum">{email.trim()}</span>) so we can match your
            payment to your booking.
          </p>
          <Button
            href={buildStripeUrl(stripeDepositLink, email.trim())}
            variant="metal"
            size="lg"
            fullWidth
            iconRight={isRedirecting ? undefined : 'arrow-right'}
            aria-disabled={isRedirecting}
            className={isRedirecting ? 'pointer-events-none opacity-70' : ''}
            onClick={() => {
              // Guard with a ref, not just the isRedirecting state: aria-disabled
              // and pointer-events-none don't stop a keyboard Enter or a fast
              // double-tap from re-firing this handler before the re-render lands.
              if (isPayingRef.current) return;
              isPayingRef.current = true;
              setIsRedirecting(true);
              clearPersistedState();
              trackEvent('begin_checkout', {
                package: selected ?? 'unknown',
                value: selectedPackage?.priceSedan ?? 0,
                currency: 'USD',
                trigger: 'manual_button',
              });
              // If the navigation is silently blocked (the mobile-Safari failure
              // this flow was built around), don't leave the button stuck forever.
              redirectResetTimeoutRef.current = setTimeout(() => {
                isPayingRef.current = false;
                setIsRedirecting(false);
              }, REDIRECT_RESET_MS);
            }}
          >
            {isRedirecting
              ? 'Redirecting…'
              : depositAmount
                ? `Pay your ${depositAmount} deposit`
                : 'Pay your deposit'}
          </Button>
        </>
      )}
    </div>
  );
}
