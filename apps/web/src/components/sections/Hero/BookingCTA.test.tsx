import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BookingCTA } from './BookingCTA';

async function checkZip(zip: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/zip/i), zip);
  await user.click(screen.getByRole('button', { name: /check/i }));
}

describe('BookingCTA (hero ZIP check)', () => {
  it('does not present itself as a numbered step', () => {
    render(<BookingCTA phoneNumber="+14429991980" />);
    expect(screen.queryByText(/step \d of \d/i)).not.toBeInTheDocument();
  });

  it('carries a serviceable ZIP into the booking flow so it is not asked twice', async () => {
    render(<BookingCTA phoneNumber="+14429991980" />);
    await checkZip('92008');
    expect(screen.getByRole('link', { name: /book your detail/i })).toHaveAttribute(
      'href',
      '/book?zip=92008',
    );
  });

  it('offers a text-us fallback instead of a dead end for an uncovered ZIP', async () => {
    render(<BookingCTA phoneNumber="+14429991980" />);
    await checkZip('90210');
    expect(screen.getByText(/may still be able to come out/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /text us/i })).toHaveAttribute(
      'href',
      'sms:+14429991980',
    );
    expect(screen.queryByRole('link', { name: /book your detail/i })).not.toBeInTheDocument();
  });
});
