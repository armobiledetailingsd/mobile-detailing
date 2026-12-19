import { Fragment, type ReactNode } from 'react';
import type { HomepageQueryResult } from '@/sanity.types';
import { RichText } from './RichText';
import { Hero } from './Hero';
import { TrustBar } from './TrustBar';
import { Services } from './Services';
import { HowItWorks } from './HowItWorks';
import { AboutSection } from './AboutSection';
import { Reviews } from './Reviews';
import { Coverage } from './Coverage';
import { DepositCallout } from './DepositCallout';
import { SmsBanner } from './SmsBanner';
import { FinalCTA } from './FinalCTA';
import { Gallery } from './Gallery';
import { Faq } from './Faq';

type PageSection = NonNullable<NonNullable<HomepageQueryResult>['sections']>[number];

type SectionsProps = {
  sections: PageSection[] | null | undefined;
  googleReviewsUrl?: string | null;
  phoneNumber?: string | null;
  /** Rendered just before the final CTA, or at the end if there is none. */
  beforeFinalCta?: ReactNode;
};

export function Sections({
  sections,
  googleReviewsUrl,
  phoneNumber,
  beforeFinalCta,
}: SectionsProps) {
  if (!sections || sections.length === 0) return <>{beforeFinalCta}</>;

  const hasFinalCta = sections.some((s) => s._type === 'finalCta');

  return (
    <>
      {sections.map((section) => {
        const rendered = renderSection(section, googleReviewsUrl, phoneNumber);
        if (section._type === 'finalCta' && beforeFinalCta) {
          return (
            <Fragment key={section._key}>
              {beforeFinalCta}
              {rendered}
            </Fragment>
          );
        }
        return rendered;
      })}
      {!hasFinalCta && beforeFinalCta}
    </>
  );
}

function renderSection(
  section: PageSection,
  googleReviewsUrl: string | null | undefined,
  phoneNumber: string | null | undefined,
) {
  switch (section._type) {
    case 'richText':
      return <RichText key={section._key} body={section.body} />;
    case 'heroSection':
      return <Hero key={section._key} {...section} phoneNumber={phoneNumber} />;
    case 'trustBar':
      return <TrustBar key={section._key} {...section} />;
    case 'servicesSection':
      return <Services key={section._key} {...section} />;
    case 'howItWorks':
      return <HowItWorks key={section._key} {...section} />;
    case 'aboutSection':
      return <AboutSection key={section._key} {...section} />;
    case 'reviewsSection':
      return <Reviews key={section._key} {...section} googleReviewsUrl={googleReviewsUrl} />;
    case 'coverageSection':
      return <Coverage key={section._key} {...section} />;
    case 'depositCallout':
      return <DepositCallout key={section._key} {...section} />;
    case 'smsBanner':
      return <SmsBanner key={section._key} {...section} />;
    case 'finalCta':
      return <FinalCTA key={section._key} {...section} />;
    case 'gallery':
      return <Gallery key={section._key} {...section} />;
    case 'faqSection':
      return <Faq key={section._key} {...section} />;
    default:
      if (process.env.NODE_ENV !== 'production') {
        const unknown = section as { _type: string; _key: string };
        return (
          <div
            key={unknown._key}
            data-unknown-section={unknown._type}
            style={{
              padding: '16px 20px',
              background: '#ff000022',
              color: '#ff4444',
              fontFamily: 'monospace',
              fontSize: 13,
            }}
          >
            Unknown section type: <code>{unknown._type}</code>
          </div>
        );
      }
      return null;
  }
}
