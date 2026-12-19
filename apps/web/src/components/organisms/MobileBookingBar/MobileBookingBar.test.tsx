import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MobileBookingBar } from './MobileBookingBar';

const usePathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => usePathname() }));

describe('MobileBookingBar', () => {
  beforeEach(() => {
    usePathname.mockReturnValue('/');
  });

  it('links to the booking flow, a call and a text', () => {
    render(<MobileBookingBar phoneNumber="+17605551234" />);
    expect(screen.getByRole('link', { name: /book your detail/i })).toHaveAttribute('href', '/book');
    expect(screen.getByRole('link', { name: /call us/i })).toHaveAttribute(
      'href',
      'tel:+17605551234',
    );
    expect(screen.getByRole('link', { name: /text us/i })).toHaveAttribute(
      'href',
      'sms:+17605551234',
    );
  });

  it('falls back to the default number when site settings have none', () => {
    render(<MobileBookingBar phoneNumber={null} />);
    expect(screen.getByRole('link', { name: /call us/i })).toHaveAttribute(
      'href',
      'tel:+14429991980',
    );
  });

  it.each(['/book', '/book/confirmed'])('is hidden on %s', (path) => {
    usePathname.mockReturnValue(path);
    const { container } = render(<MobileBookingBar phoneNumber="+17605551234" />);
    expect(container).toBeEmptyDOMElement();
  });
});
