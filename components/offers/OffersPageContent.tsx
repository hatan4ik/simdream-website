'use client';

import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import { OFFERS_COPY_HE } from '@/lib/offers/copy/he';
import type { OffersCopy } from '@/lib/offers/copy/types';
import { loadOffersCopy } from '@/lib/offers/load-offers-copy';
import type { BirthdayExample, DaytimePromotion, SaluteHeroesOffer } from '@/lib/offers/offers-data';
import { BirthdaySection } from './BirthdaySection';
import { CrewClubBanner } from './CrewClubBanner';
import { FinePrintSection } from './FinePrintSection';
import { MoreOffersSection } from './MoreOffersSection';
import { OffersHero } from './OffersHero';
import { SaluteHeroesSection } from './SaluteHeroesSection';
import { useBirthdayCapability } from './use-birthday-capability';

export interface OffersPageContentProps {
  initialLanguage?: Language;
  initialCopy?: OffersCopy;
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
  birthdayExample,
  saluteHeroesOffer,
  daytimePromo,
  giftCardRange,
  consumerTrackSavingPercent,
  proTrackSavingMinPercent,
  proTrackSavingMaxPercent,
}: OffersPageContentProps) {
  const { language } = useLanguage();
  const copy = useLocalizedCopy(
    language,
    initialLanguage ?? 'he',
    initialCopy ?? OFFERS_COPY_HE,
    loadOffersCopy
  );
  const enforceable = useBirthdayCapability();

  return (
    <div className="flex-1 w-full min-w-0 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <OffersHero copy={copy} />
      <BirthdaySection copy={copy} language={language} enforceable={enforceable} example={birthdayExample} />
      <CrewClubBanner language={language} />
      <SaluteHeroesSection language={language} offer={saluteHeroesOffer} />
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
