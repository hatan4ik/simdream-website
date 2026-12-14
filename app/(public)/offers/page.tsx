import React from 'react';
import type { Metadata } from 'next';
import { OffersPageContent } from '@/components/offers';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
  getSaluteHeroesOffer,
} from '@/lib/offers/offers-data';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('offers');
}

export default async function OffersPage() {
  const proTrackSavingRange = getProTrackSavingRange();
  return (
    <OffersPageContent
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
