'use client';

import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { TrackedLink } from '@/components/atoms/TrackedLink';
import { createDocDataAttribute } from '@/lib/sanity/dataAttribute';
import { urlForImage } from '@/lib/sanity/image';
import { resolveNavHref } from '@/lib/nav';
import type { HeaderNavigationQueryResult, SiteSettingsQueryResult } from '@/sanity.types';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useDialogA11y } from '@/lib/useDialogA11y';

const FALLBACK_PHONE_HREF = 'tel:+14429991980';
const FALLBACK_PHONE_LABEL = '(442) 999-1980';

const FALLBACK_LINKS = [
  { label: 'Services', href: '/#services', openInNewTab: false },
  { label: 'How it works', href: '/#how-it-works', openInNewTab: false },
  { label: 'Portfolio', href: '/#gallery', openInNewTab: false },
  { label: 'Reviews', href: '/#reviews', openInNewTab: false },
  { label: 'Coverage', href: '/#coverage', openInNewTab: false },
];

type SiteHeaderProps = {
  navigation: HeaderNavigationQueryResult;
  siteName: string;
  logo?: NonNullable<SiteSettingsQueryResult>['logo'];
  phoneNumber?: string | null;
  phoneDisplay?: string | null;
};

export function SiteHeader({ navigation, siteName, logo, phoneNumber, phoneDisplay }: SiteHeaderProps) {
  const initial = siteName.trim().charAt(0).toUpperCase();
  const logoUrl = logo?.asset ? urlForImage(logo).width(68).height(68).fit('crop').url() : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const { containerRef } = useDialogA11y<HTMLDivElement>({ isOpen: menuOpen, onClose: closeMenu });
  const sanityLinks = navigation?.links ?? [];
  const navLinks = sanityLinks.length > 0 ? sanityLinks : FALLBACK_LINKS;
  const phoneHref = phoneNumber ? `tel:${phoneNumber}` : FALLBACK_PHONE_HREF;
  const phoneLabel = phoneDisplay ?? FALLBACK_PHONE_LABEL;

  return (
    <>
      <header
        data-component="site-header"
        data-sanity={navigation ? createDocDataAttribute(navigation).toString() : undefined}
        className="sticky top-0 z-50 h-[72px] flex items-center px-6 bg-[rgba(12,14,16,.86)] backdrop-blur-[14px] border-b border-[rgba(255,255,255,0.09)]"
      >
        {/* Brand mark */}
        <Link
          href="/"
          aria-label={siteName}
          className="flex items-center gap-[10px] no-underline shrink-0"
        >
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt=""
              width={34}
              height={34}
              className="rounded-[9px] shrink-0 object-cover"
            />
          ) : (
            <span className="w-[34px] h-[34px] flex items-center justify-center bg-elev-d border border-[rgba(255,255,255,0.12)] rounded-[9px] font-sans font-bold text-[16px] text-platinum shrink-0">
              {initial}
            </span>
          )}
          <span className="font-sans font-semibold text-[15px] tracking-[0.06em] text-platinum">
            {siteName}
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex gap-7 ml-10">
          {navLinks.map((link) =>
            link.href ? (
              <a
                key={link.href}
                href={resolveNavHref(link.href)}
                target={link.openInNewTab ? '_blank' : undefined}
                rel={link.openInNewTab ? 'noopener noreferrer' : undefined}
                className="font-sans text-[14px] font-normal text-platinum no-underline"
              >
                {link.label}
              </a>
            ) : (
              <span key={link.label} className="text-[14px] text-steel">
                {link.label}
              </span>
            ),
          )}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-3 ml-auto">
          <TrackedLink
            href={phoneHref}
            event="click_to_call"
            eventParams={{ location: 'header' }}
            aria-label={`Call ${phoneLabel}`}
            className="hidden lg:flex items-center gap-[6px] font-sans text-[14px] text-platinum no-underline"
          >
            <Icon name="phone" size={15} />
            {phoneLabel}
          </TrackedLink>
          <div className="hidden lg:block">
            <Button href="/book" variant="metal" size="sm">
              Book now
            </Button>
          </div>
          {/* Mobile tap-to-call */}
          <TrackedLink
            href={phoneHref}
            event="click_to_call"
            eventParams={{ location: 'header' }}
            aria-label={`Call ${phoneLabel}`}
            className="flex lg:hidden items-center justify-center text-platinum min-w-11 min-h-11"
          >
            <Icon name="phone" size={20} />
          </TrackedLink>
          {/* Mobile hamburger */}
          <button
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="flex lg:hidden items-center justify-center bg-transparent border-0 cursor-pointer text-platinum min-w-11 min-h-11"
          >
            <Icon name="menu" size={22} />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          ref={containerRef}
          role="dialog"
          aria-modal={true}
          aria-label="Navigation menu"
          className="fixed inset-0 z-[100] bg-[rgba(12,14,16,.95)] backdrop-blur-[16px] flex flex-col p-6"
          onClick={closeMenu}
        >
          <div
            className="flex justify-between mb-10"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-sans font-semibold text-[15px] text-platinum tracking-[0.06em]">
              {siteName}
            </span>
            <button
              aria-label="Close menu"
              onClick={closeMenu}
              className="flex items-center justify-center bg-transparent border-0 cursor-pointer text-platinum min-w-11 min-h-11"
            >
              <Icon name="x" size={22} />
            </button>
          </div>
          <nav className="flex flex-col gap-2">
            {navLinks.map((link) =>
              link.href ? (
                <a
                  key={link.href}
                  href={resolveNavHref(link.href)}
                  onClick={closeMenu}
                  className="text-[22px] font-medium text-platinum no-underline py-2"
                >
                  {link.label}
                </a>
              ) : (
                <span
                  key={link.label}
                  className="text-[22px] font-medium text-steel py-2"
                >
                  {link.label}
                </span>
              ),
            )}
          </nav>
          <div className="mt-auto flex flex-col gap-3">
            <TrackedLink
              href={phoneHref}
              event="click_to_call"
              eventParams={{ location: 'header' }}
              className="text-[16px] text-silver no-underline"
            >
              {phoneLabel}
            </TrackedLink>
            <Button href="/book" variant="metal" size="lg" fullWidth onClick={closeMenu}>
              Book now
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
