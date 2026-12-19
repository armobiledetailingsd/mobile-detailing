import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CORE_ZIPS } from '@/lib/booking/packages';
import { submitLead } from '@/app/book/actions';
import { BookingFlow } from './BookingFlow';

// The real server action emails the owner via Resend; never call it in tests.
vi.mock('@/app/book/actions', () => ({
  submitLead: vi.fn().mockResolvedValue({ ok: true }),
}));

const PERSIST_DEBOUNCE_MS = 300;

async function waitForPersist() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, PERSIST_DEBOUNCE_MS + 50));
  });
}

const PROPS = {
  calendlyUrls: {
    bronze: 'https://calendly.com/ar-detailing/bronze-detail',
    silver: 'https://calendly.com/ar-detailing/silver-detail',
    gold: 'https://calendly.com/ar-detailing/gold-detail',
  },
  stripeDepositLink: 'https://buy.stripe.com/test_abc123',
  textPhoneNumber: '+14429991980',
};

const GOOD_ZIP = [...CORE_ZIPS][0] as string;

async function pickPackage(name = /silver/i) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name }));
}

// zip: null leaves the ZIP field untouched (e.g. when it was prefilled).
async function fillContact(
  overrides: { email?: string; phone?: string; zip?: string | null } = {},
) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/name/i), 'Sam Jones');
  await user.type(screen.getByLabelText(/email/i), overrides.email ?? 'sam@example.com');
  if (overrides.phone !== '') {
    await user.type(screen.getByLabelText(/phone/i), overrides.phone ?? '760-555-1234');
  }
  if (overrides.zip !== null) {
    await user.type(screen.getByLabelText(/zip/i), overrides.zip ?? GOOD_ZIP);
  }
  await user.click(screen.getByRole('button', { name: /continue/i }));
}

function scheduleViaCalendlyMessage() {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://calendly.com',
        data: { event: 'calendly.event_scheduled' },
      }),
    );
  });
}

describe('BookingFlow package step', () => {
  it('starts on the package step with all three options', () => {
    render(<BookingFlow {...PROPS} />);
    expect(screen.getByText(/step 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /bronze/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /silver/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /gold/i })).toBeInTheDocument();
  });

  it('advances to the contact step after picking a package', async () => {
    render(<BookingFlow {...PROPS} />);
    await pickPackage();
    expect(screen.getByText(/step 2 of 3/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/zip/i)).toBeInTheDocument();
  });

  it('skips straight to contact when a package is preselected', () => {
    render(<BookingFlow {...PROPS} initialPackage="gold" />);
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
    expect(screen.getByText(/gold/i)).toBeInTheDocument();
  });

  it('returns to the package step via the change affordance', async () => {
    render(<BookingFlow {...PROPS} initialPackage="gold" />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /change/i }));
    expect(screen.getByText(/step 1 of 3/i)).toBeInTheDocument();
  });
});

describe('BookingFlow contact step', () => {
  it('blocks progress on an invalid email', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ email: 'not-an-email' });
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('blocks progress on an unserviceable ZIP', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '00000' });
    expect(screen.getByRole('alert')).toHaveTextContent(/outside our usual area/i);
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('marks the invalid field and ties its message to it for assistive tech', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ email: 'not-an-email' });
    const message = screen.getByText(/valid email/i);
    const emailInput = screen.getByLabelText(/email/i);
    const zipInput = screen.getByLabelText(/zip/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveAttribute('aria-describedby', message.id);
    expect(emailInput).toHaveFocus();
    expect(zipInput).toHaveAttribute('aria-invalid', 'false');
    expect(zipInput).not.toHaveAttribute('aria-describedby');
  });

  it('shows every problem at once, each next to its own field', async () => {
    const user = userEvent.setup();
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/enter your name/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/valid phone/i)).toBeInTheDocument();
    expect(screen.getByText(/5-digit zip/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toHaveFocus();
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('requires a name', async () => {
    const user = userEvent.setup();
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await user.type(screen.getByLabelText(/email/i), 'sam@example.com');
    await user.type(screen.getByLabelText(/phone/i), '760-555-1234');
    await user.type(screen.getByLabelText(/zip/i), GOOD_ZIP);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/enter your name/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('clears a field error once the visitor edits that field', async () => {
    const user = userEvent.setup();
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.type(screen.getByLabelText(/name/i), 'S');
    expect(screen.queryByText(/enter your name/i)).not.toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
  });

  it('requires a phone number', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ phone: '' });
    expect(screen.getByText(/valid phone/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('blocks progress on an invalid phone number', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ phone: '555-1234' });
    expect(screen.getByText(/valid phone/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it('uses a phone-friendly input', () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    const phone = screen.getByLabelText(/phone/i);
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('autocomplete', 'tel');
  });

  it('prefills the ZIP carried over from the hero check', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" initialZip={GOOD_ZIP} />);
    expect(screen.getByLabelText(/zip/i)).toHaveValue(GOOD_ZIP);
    await fillContact({ zip: null });
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
  });

  it('offers a text-us fallback instead of a dead end for an uncovered ZIP', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '00000' });
    expect(screen.getByRole('alert')).toHaveTextContent(/may still be able to come out/i);
    expect(screen.getByRole('link', { name: /text us/i })).toHaveAttribute(
      'href',
      'sms:+14429991980',
    );
  });
});

describe('BookingFlow schedule step', () => {
  it("advances to the schedule step with the selected package's prefilled Calendly iframe", async () => {
    render(<BookingFlow {...PROPS} />);
    await pickPackage(/silver/i);
    await fillContact();
    expect(screen.getByText(/step 3 of 3/i)).toBeInTheDocument();
    const iframe = screen.getByTitle(/pick a time/i) as HTMLIFrameElement;
    const src = new URL(iframe.src);
    expect(src.origin + src.pathname).toBe(PROPS.calendlyUrls.silver);
    expect(src.searchParams.get('email')).toBe('sam@example.com');
    expect(src.searchParams.get('name')).toBe('Sam Jones');
  });

  it('uses the bronze URL when bronze is selected', async () => {
    render(<BookingFlow {...PROPS} initialPackage="bronze" />);
    await fillContact();
    const iframe = screen.getByTitle(/pick a time/i) as HTMLIFrameElement;
    const src = new URL(iframe.src);
    expect(src.origin + src.pathname).toBe(PROPS.calendlyUrls.bronze);
  });

  it('offers a fallback Stripe deposit link alongside the Calendly fallback', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
    const calendlyLink = screen.getByRole('link', { name: /book directly on calendly/i });
    const calendlyHref = new URL((calendlyLink as HTMLAnchorElement).href);
    expect(calendlyHref.origin + calendlyHref.pathname).toBe(PROPS.calendlyUrls.silver);
    const payLink = screen.getByRole('link', { name: /pay your deposit here/i });
    const href = new URL((payLink as HTMLAnchorElement).href);
    expect(href.origin + href.pathname).toBe(PROPS.stripeDepositLink);
    expect(href.searchParams.get('prefilled_email')).toBe('sam@example.com');
  });

  it('advances to the pay step when Calendly reports event_scheduled', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
    const payLink = screen.getByRole('link', { name: /pay .*deposit/i });
    const href = new URL((payLink as HTMLAnchorElement).href);
    expect(href.origin + href.pathname).toBe(PROPS.stripeDepositLink);
    expect(href.searchParams.get('prefilled_email')).toBe('sam@example.com');
  });

  it('ignores scheduled messages from non-Calendly origins', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example.com',
          data: { event: 'calendly.event_scheduled' },
        }),
      );
    });
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
  });
});

describe('pay step', () => {
  it('does not auto-navigate away from the pay step on its own', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();

    // Regression guard for the mobile bug: nothing should navigate or reset
    // the step on a timer. If it did, this would no longer be step 4.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
    expect(screen.queryByText(/redirecting/i)).not.toBeInTheDocument();
  });

  it('shows a redirecting state only after the deposit button is tapped', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();

    const user = userEvent.setup();
    const payLink = screen.getByRole('link', { name: /pay your deposit/i });
    await user.click(payLink);

    expect(screen.getByRole('link', { name: /redirecting/i })).toBeInTheDocument();
  });

  it('ignores a second tap while already redirecting instead of firing twice', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();

    const user = userEvent.setup();
    const payLink = screen.getByRole('link', { name: /pay your deposit/i });
    await user.click(payLink);
    // A second activation (e.g. a fast double-tap, or a keyboard Enter that
    // lands before pointer-events-none takes visual effect) must be a no-op:
    // the click guard is a ref, not just the disabled styling.
    await user.click(screen.getByRole('link', { name: /redirecting/i }));

    expect(screen.getByRole('link', { name: /redirecting/i })).toBeInTheDocument();
  });

  it('clears persisted progress once the deposit button is tapped', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();
    await waitForPersist();
    expect(sessionStorage.getItem('booking-flow-state')).not.toBeNull();

    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: /pay your deposit/i }));

    expect(sessionStorage.getItem('booking-flow-state')).toBeNull();
  });

  it('resets to a tappable state if the redirect never actually navigates away', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<BookingFlow {...PROPS} initialPackage="silver" />);
      await fillContact();
      scheduleViaCalendlyMessage();

      const user = userEvent.setup({ delay: null });
      await user.click(screen.getByRole('link', { name: /pay your deposit/i }));
      expect(screen.getByRole('link', { name: /redirecting/i })).toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(5100);
      });

      expect(screen.getByRole('link', { name: /pay your deposit/i })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('resuming an in-progress booking', () => {
  it('restores step, package, and contact info after a remount', async () => {
    const { unmount } = render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
    await waitForPersist();
    unmount();

    render(<BookingFlow {...PROPS} />);
    expect(await screen.findByText(/step 3 of 3/i)).toBeInTheDocument();
    expect(screen.getByTitle(/pick a time/i)).toBeInTheDocument();
  });

  it('ignores saved state older than the max age', async () => {
    sessionStorage.setItem(
      'booking-flow-state',
      JSON.stringify({
        step: 'pay',
        selected: 'gold',
        name: 'Stale Person',
        email: 'stale@example.com',
        zip: '00000',
        savedAt: Date.now() - 3 * 60 * 60 * 1000,
      }),
    );

    render(<BookingFlow {...PROPS} />);
    expect(await screen.findByText(/step 1 of 3/i)).toBeInTheDocument();
  });

  it('ignores saved state with an unrecognized step', async () => {
    sessionStorage.setItem(
      'booking-flow-state',
      JSON.stringify({
        step: 'checkout', // not a real Step value
        selected: 'gold',
        name: 'Someone',
        email: 'someone@example.com',
        zip: GOOD_ZIP,
        savedAt: Date.now(),
      }),
    );

    render(<BookingFlow {...PROPS} />);
    expect(await screen.findByText(/step 1 of 3/i)).toBeInTheDocument();
  });

  it('ignores restored progress that belongs to a different package than the page requested', async () => {
    sessionStorage.setItem(
      'booking-flow-state',
      JSON.stringify({
        step: 'contact',
        selected: 'silver',
        name: 'Sam Jones',
        email: 'sam@example.com',
        zip: GOOD_ZIP,
        savedAt: Date.now(),
      }),
    );

    render(<BookingFlow {...PROPS} initialPackage="gold" />);
    expect(await screen.findByText(/step 1 of 2/i)).toBeInTheDocument();
    expect(screen.getByText(/gold/i)).toBeInTheDocument();
  });
});

describe('analytics events', () => {
  type DataLayerWindow = Window & { dataLayer?: unknown[] };
  // Events are queued as gtag commands: ['event', name, params].
  const pushed = (name: string) =>
    ((window as DataLayerWindow).dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter(([command, eventName]) => command === 'event' && eventName === name)
      .map(([, , params]) => params);

  beforeEach(() => {
    delete (window as DataLayerWindow).dataLayer;
    sessionStorage.clear();
  });

  it('pushes schedule_appointment once when Calendly reports a booking, even if the message repeats', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    scheduleViaCalendlyMessage();
    scheduleViaCalendlyMessage();
    expect(pushed('schedule_appointment')).toEqual([{ package: 'silver' }]);
  });

  it('pushes open_calendly_direct when the visitor books in a new Calendly tab', async () => {
    render(<BookingFlow {...PROPS} initialPackage="gold" />);
    await fillContact();
    const link = screen.getByRole('link', { name: /book directly on calendly/i });
    link.addEventListener('click', (e) => e.preventDefault());
    const user = userEvent.setup();
    await user.click(link);
    expect(pushed('open_calendly_direct')).toEqual([{ package: 'gold' }]);
  });
});

describe('lead notification', () => {
  beforeEach(() => {
    vi.mocked(submitLead).mockClear();
    sessionStorage.clear();
  });

  it('sends the lead to the owner as soon as the contact step is submitted', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    expect(submitLead).toHaveBeenCalledTimes(1);
    expect(submitLead).toHaveBeenCalledWith({
      name: 'Sam Jones',
      email: 'sam@example.com',
      phone: '760-555-1234',
      zip: GOOD_ZIP,
      package: 'silver',
      honeypot: '',
    });
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
  });

  it('still sends the lead for an uncovered ZIP, since the owner may make the trip', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '90210' });
    expect(submitLead).toHaveBeenCalledWith(expect.objectContaining({ zip: '90210' }));
  });

  it('does not send a lead when the phone or email is invalid', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ phone: '555-1234' });
    expect(submitLead).not.toHaveBeenCalled();
  });

  it('does not send the same lead twice if the visitor resubmits unchanged details', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '90210' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(submitLead).toHaveBeenCalledTimes(1);
  });

  it('lets the visitor continue even if the lead email fails', async () => {
    vi.mocked(submitLead).mockRejectedValueOnce(new Error('network down'));
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact();
    expect(screen.getByText(/step 2 of 2/i)).toBeInTheDocument();
  });
});

describe('lead notification hardening', () => {
  beforeEach(() => {
    vi.mocked(submitLead).mockReset().mockResolvedValue({ ok: true });
    sessionStorage.clear();
  });

  it('uses a honeypot that browser autofill will not match (#2)', () => {
    const { container } = render(<BookingFlow {...PROPS} initialPackage="silver" />);
    const hp = container.querySelector('input[tabindex="-1"]') as HTMLInputElement;
    expect(hp).not.toBeNull();
    expect(hp.name).not.toMatch(
      /company|organi[sz]ation|name|email|phone|tel|address|url|website/i,
    );
    expect(hp.getAttribute('autocomplete')).not.toBe('off');
    expect(screen.queryByLabelText(/company/i)).not.toBeInTheDocument();
  });

  it('retries a lead the server could not send when the visitor resubmits (#3)', async () => {
    vi.mocked(submitLead).mockResolvedValueOnce({ ok: false });
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '90210' });
    await act(async () => {});
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(submitLead).toHaveBeenCalledTimes(2);
  });

  it('asks for a 5-digit ZIP instead of showing the outside-area fallback, and sends nothing (#4)', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '9200' });
    expect(screen.getByText(/5-digit zip/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /text us/i })).not.toBeInTheDocument();
    expect(submitLead).not.toHaveBeenCalled();
  });

  it('prefers the ZIP just checked in the hero over one saved from an earlier visit (#8)', () => {
    sessionStorage.setItem(
      'booking-flow-state',
      JSON.stringify({
        step: 'contact',
        selected: 'silver',
        name: '',
        email: '',
        phone: '',
        zip: '92010',
        savedAt: Date.now(),
      }),
    );
    render(<BookingFlow {...PROPS} initialPackage="silver" initialZip="92008" />);
    expect(screen.getByLabelText(/zip/i)).toHaveValue('92008');
  });

  it('sends one email per contact, not one per correction (#9)', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '90210' });
    const user = userEvent.setup();
    const zip = screen.getByLabelText(/zip/i);
    await user.clear(zip);
    await user.type(zip, '90211');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const name = screen.getByLabelText(/name/i);
    await user.type(name, 'son');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(submitLead).toHaveBeenCalledTimes(1);
  });

  it('does send again when the contact details themselves change (#9)', async () => {
    render(<BookingFlow {...PROPS} initialPackage="silver" />);
    await fillContact({ zip: '90210' });
    const user = userEvent.setup();
    const phone = screen.getByLabelText(/phone/i);
    await user.clear(phone);
    await user.type(phone, '760-555-9999');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(submitLead).toHaveBeenCalledTimes(2);
  });
});

describe('hydration', () => {
  it('hydrates server HTML without a mismatch when saved progress exists', async () => {
    const { renderToString } = await import('react-dom/server');
    const { hydrateRoot } = await import('react-dom/client');
    // The server has no sessionStorage, so its HTML is always the fresh flow.
    const html = renderToString(<BookingFlow {...PROPS} />);
    sessionStorage.setItem(
      'booking-flow-state',
      JSON.stringify({
        step: 'schedule',
        selected: 'silver',
        name: 'Sam Jones',
        email: 'sam@example.com',
        phone: '760-555-1234',
        zip: GOOD_ZIP,
        savedAt: Date.now(),
      }),
    );
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = html;
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <BookingFlow {...PROPS} />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container).toHaveTextContent(/step 3 of 3/i);
    act(() => root?.unmount());
    container.remove();
  });
});
