import React from 'react';
import { OffersPageContent } from '@/components/offers';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
} from '@/lib/offers/offers-data';

export default function OffersPage() {
  const proTrackSavingRange = getProTrackSavingRange();
  return (
    <OffersPageContent
      birthdayExample={getBirthdayExample()}
      daytimePromo={getDaytimePromotion()}
      giftCardRange={getGiftCardRange()}
      consumerTrackSavingPercent={getConsumerTrackSavingPercent()}
      proTrackSavingMinPercent={proTrackSavingRange.minPercent}
      proTrackSavingMaxPercent={proTrackSavingRange.maxPercent}
    />
  );
}
