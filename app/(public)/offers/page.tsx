import React from 'react';
import type { Metadata } from 'next';
import { OffersPageContent } from '@/components/offers';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
  getSaluteHeroesOffer,
} from '@/lib/offers/offers-data';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('offers');
}

export default async function OffersPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialNamespaceCopy = await getServerNamespaceCopy('offers', initialLanguage);
  const proTrackSavingRange = getProTrackSavingRange();
  return (
    <OffersPageContent
      initialLanguage={initialLanguage}
      initialNamespaceCopy={initialNamespaceCopy}
      birthdayExample={getBirthdayExample()}
      saluteHeroesOffer={getSaluteHeroesOffer()}
      daytimePromo={getDaytimePromotion()}
      giftCardRange={getGiftCardRange()}
      consumerTrackSavingPercent={getConsumerTrackSavingPercent()}
      proTrackSavingMinPercent={proTrackSavingRange.minPercent}
      proTrackSavingMaxPercent={proTrackSavingRange.maxPercent}
    />
  );
}
