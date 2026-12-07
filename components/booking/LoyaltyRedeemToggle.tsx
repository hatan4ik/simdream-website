'use client';

import { Award, Check, Sparkles } from 'lucide-react';
import { BidiText } from '@/components/crew-club/BidiText';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  REDEEM_CAP_OFFPEAK_PERCENT,
  REDEEM_CAP_PEAK_PERCENT,
  REDEEM_MIN_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { getCrewClubMemberCopy } from '@/lib/loyalty/member-copy';
import { formatCurrency } from '@/lib/utils';
import type { BookingLoyalty } from './hooks/use-booking-loyalty';

interface LoyaltyRedeemToggleProps {
  loyalty?: BookingLoyalty;
}

export function LoyaltyRedeemToggle({ loyalty }: LoyaltyRedeemToggleProps) {
  const { language } = useLanguage();
  if (!loyalty || !loyalty.enabled) return null;

  const copy = getCrewClubMemberCopy(language).booking;
  const showRedeemBox =
    loyalty.signedIn &&
    (loyalty.maxRedeemableIls > 0 || (loyalty.blockedByOtherOffer && loyalty.balanceIls >= REDEEM_MIN_ILS));
  const showEarnPreview = !loyalty.isNoiseFreeBooking && loyalty.estimatedEarnIls > 0 && !loyalty.applied;

  if (!showRedeemBox && !showEarnPreview) return null;

  const capLabel = `${loyalty.isOffPeak ? REDEEM_CAP_OFFPEAK_PERCENT : REDEEM_CAP_PEAK_PERCENT}%`;
  const maxAmountLabel = `₪${loyalty.maxRedeemableIls.toLocaleString('en-US')}`;
  const balanceLabel = `₪${loyalty.balanceIls.toLocaleString('en-US')}`;

  return (
    <div className="space-y-2 pt-1" data-loyalty-booking-block>
      {showRedeemBox && (
        <div
          className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-2.5"
          data-loyalty-redeem-toggle
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Award className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>{copy.toggleTitle}</span>
            </div>
            <span className="text-xs font-mono text-slate-400">
              <BidiText text={copy.balanceAvailable.replace('{balance}', balanceLabel)} />
            </span>
          </div>

          {loyalty.blockedByOtherOffer ? (
            <p className="text-xs text-amber-300 leading-relaxed">
              <BidiText text={copy.blockedByOtherOffer} />
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                <BidiText
                  text={copy.toggleSubtitle.replace('{amount}', maxAmountLabel).replace('{cap}', capLabel)}
                />
              </p>
              <Button
                type="button"
                variant={loyalty.applied ? 'secondary' : 'outline'}
                size="sm"
                aria-pressed={loyalty.applied}
                onClick={loyalty.toggleApplied}
                className="whitespace-nowrap shrink-0"
              >
                {loyalty.applied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>
                      <BidiText text={copy.appliedLabel.replace('{amount}', maxAmountLabel)} /> · {copy.removeLabel}
                    </span>
                  </>
                ) : (
                  copy.applyLabel
                )}
              </Button>
            </div>
          )}
        </div>
      )}

      {showEarnPreview && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400" data-loyalty-earn-preview>
          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span>
            <BidiText
              text={copy.earnPreview.replace('{amount}', `₪${loyalty.estimatedEarnIls.toLocaleString('en-US')}`)}
            />
          </span>
        </p>
      )}
    </div>
  );
}

export function LoyaltyDiscountLine({ discountIls }: { discountIls: number }) {
  const { language } = useLanguage();
  if (discountIls <= 0) return null;
  const copy = getCrewClubMemberCopy(language).booking;

  return (
    <div data-loyalty-discount-line className="flex justify-between gap-2 text-emerald-400 font-semibold">
      <span>{copy.discountLineLabel}</span>
      <span className="font-mono shrink-0" dir="ltr">
        -{formatCurrency(discountIls)}
      </span>
    </div>
  );
}
