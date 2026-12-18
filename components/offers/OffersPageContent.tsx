'use client';

import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { OffersCopy } from '@/lib/offers/copy/types';
import type { OffersNamespaceCopy } from '@/lib/offers/offers-copy';
import { OFFERS_NAMESPACE_COPY_HE } from '@/lib/offers/offers-he';
import type { BirthdayExample, DaytimePromotion, SaluteHeroesOffer } from '@/lib/offers/offers-data';
import { BirthdaySection } from './BirthdaySection';
import { CrewClubBanner } from './CrewClubBanner';
import { FinePrintSection } from './FinePrintSection';
import { MoreOffersSection } from './MoreOffersSection';
import { OffersHero } from './OffersHero';
import { SaluteHeroesSection } from './SaluteHeroesSection';
import { useBirthdayCapability } from './use-birthday-capability';

interface OffersPageContentProps {
  initialLanguage?: Language;
  initialCopy?: OffersCopy;
  initialNamespaceCopy?: OffersNamespaceCopy;
  birthdayExample: BirthdayExample;
  saluteHeroesOffer: SaluteHeroesOffer;
  daytimePromo: DaytimePromotion;
  giftCardRange: { minIls: number; maxIls: number };
  consumerTrackSavingPercent: number;
  proTrackSavingMinPercent: number;
  proTrackSavingMaxPercent: number;
}

/** The whole /offers page. Copy resolves by language code, never by text direction. */
export function OffersPageContent({
  initialLanguage,
  initialCopy,
  initialNamespaceCopy,
  birthdayExample,
  saluteHeroesOffer,
  daytimePromo,
  giftCardRange,
  consumerTrackSavingPercent,
  proTrackSavingMinPercent,
  proTrackSavingMaxPercent,
}: OffersPageContentProps) {
  const { language } = useLanguage();
  const namespaceCopy = useNamespaceCopy(
    'offers',
    initialNamespaceCopy ? (initialLanguage ?? 'he') : 'he',
    initialNamespaceCopy ?? OFFERS_NAMESPACE_COPY_HE
  );
  const copy = initialCopy && (!initialLanguage || initialLanguage === language) ? initialCopy : namespaceCopy.page;
  const enforceable = useBirthdayCapability();

  return (
    <div className="flex-1 w-full min-w-0 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <OffersHero copy={copy} />
      <BirthdaySection copy={copy} language={language} enforceable={enforceable} example={birthdayExample} />
      <CrewClubBanner language={language} copy={namespaceCopy.crewClubPromo} />
      <SaluteHeroesSection language={language} offer={saluteHeroesOffer} copy={namespaceCopy.saluteHeroes} />
      <MoreOffersSection
        copy={copy}
        daytimePromo={daytimePromo}
        giftCardRange={giftCardRange}
        consumerTrackSavingPercent={consumerTrackSavingPercent}
        proTrackSavingMinPercent={proTrackSavingMinPercent}
        proTrackSavingMaxPercent={proTrackSavingMaxPercent}
      />
      <FinePrintSection copy={copy} />
    </div>
  );
}
