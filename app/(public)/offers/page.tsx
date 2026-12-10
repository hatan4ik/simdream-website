import React from 'react';
import { OffersPageContent } from '@/components/offers';
import { OFFERS_COPY } from '@/lib/offers/offers-copy';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
  getSaluteHeroesOffer,
} from '@/lib/offers/offers-data';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function OffersPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = OFFERS_COPY[initialLanguage] || OFFERS_COPY.en;
  const proTrackSavingRange = getProTrackSavingRange();
  return (
    <OffersPageContent
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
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
