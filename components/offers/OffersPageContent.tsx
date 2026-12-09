'use client';

import React, { useEffect, useState } from 'react';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { OFFERS_COPY_HE } from '@/lib/offers/copy/he';
import type { OffersCopy } from '@/lib/offers/copy/types';
import { loadOffersCopy } from '@/lib/offers/load-offers-copy';
import type { BirthdayExample, DaytimePromotion } from '@/lib/offers/offers-data';
import { BirthdaySection } from './BirthdaySection';
import { CrewClubBanner } from './CrewClubBanner';
import { FinePrintSection } from './FinePrintSection';
import { MoreOffersSection } from './MoreOffersSection';
import { OffersHero } from './OffersHero';
import { useBirthdayCapability } from './use-birthday-capability';

export interface OffersPageContentProps {
  initialLanguage?: Language;
  initialCopy?: OffersCopy;
  birthdayExample: BirthdayExample;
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
  daytimePromo,
  giftCardRange,
  consumerTrackSavingPercent,
  proTrackSavingMinPercent,
  proTrackSavingMaxPercent,
}: OffersPageContentProps) {
  const { language } = useLanguage();
  const [copyByLang, setCopyByLang] = useState<Partial<Record<Language, OffersCopy>>>(() => ({
    he: OFFERS_COPY_HE,
    ...(initialLanguage && initialCopy ? { [initialLanguage]: initialCopy } : {}),
  }));

  useEffect(() => {
    if (copyByLang[language]) return;
    let cancelled = false;
    void loadOffersCopy(language).then((loaded) => {
      if (!cancelled) {
        setCopyByLang((prev) => (prev[language] === loaded ? prev : { ...prev, [language]: loaded }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [copyByLang, language]);

  const copy = copyByLang[language] ?? initialCopy ?? OFFERS_COPY_HE;
  const enforceable = useBirthdayCapability();

  return (
    <div className="flex-1 w-full min-w-0 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <OffersHero copy={copy} />
      <BirthdaySection copy={copy} language={language} enforceable={enforceable} example={birthdayExample} />
      <CrewClubBanner language={language} />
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
