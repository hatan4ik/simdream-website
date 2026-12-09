'use client';

import { Award, Check } from 'lucide-react';
import { BidiText } from '@/components/crew-club/BidiText';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import {
  REDEEM_CAP_OFFPEAK_PERCENT,
  REDEEM_CAP_PEAK_PERCENT,
  REDEEM_MIN_POINTS,
  type OffPeakUpgradeId,
} from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { loadCrewClubPhase2Copy } from '@/lib/loyalty/load-phase2-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { CREW_CLUB_PHASE2_COPY_EN } from '@/lib/loyalty/phase2-copy/en';
import type { CrewClubBookingUpgradesCopy } from '@/lib/loyalty/phase2-copy/types';
import { getPtsUnit } from '@/lib/loyalty/points-unit';
import { formatCurrency } from '@/lib/utils';
import type { BookingLoyalty } from './hooks/use-booking-loyalty';

interface LoyaltyRedeemToggleProps {
  loyalty?: BookingLoyalty;
}

function labelForUpgrade(id: OffPeakUpgradeId, copy: CrewClubBookingUpgradesCopy): string {
  if (id === 'extra_jumpseat') return copy.extraJumpseatLabel;
  if (id === 'offpeak_plus_30m') return copy.plus30mLabel;
  return copy.moduleLabel;
}

export function LoyaltyRedeemToggle({ loyalty }: LoyaltyRedeemToggleProps) {
  if (!loyalty || !loyalty.enabled) return null;
  return <LoyaltyRedeemToggleContent loyalty={loyalty} />;
}

function LoyaltyRedeemToggleContent({ loyalty }: { loyalty: BookingLoyalty }) {
  const { language } = useLanguage();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_MEMBER_COPY_EN, loadCrewClubMemberCopy).booking;
  const upgradesCopy = useLocalizedCopy(language, 'en', CREW_CLUB_PHASE2_COPY_EN, loadCrewClubPhase2Copy).bookingUpgrades;
  const ptsUnit = getPtsUnit(language);
  const showUpgrades = !loyalty.isNoiseFreeBooking && loyalty.availableUpgrades.length > 0 && !loyalty.blockedByOtherOffer;
  const showRedeemBox =
    loyalty.signedIn &&
    (loyalty.maxRedeemableIls > 0 || showUpgrades || (loyalty.blockedByOtherOffer && loyalty.balanceIls >= REDEEM_MIN_POINTS));
  const showEarnPreview =
    !loyalty.isNoiseFreeBooking && loyalty.estimatedEarnIls > 0 && !loyalty.applied && !loyalty.selectedUpgradeId;

  if (!showRedeemBox && !showEarnPreview) return null;

  const capLabel = `${loyalty.isOffPeak ? REDEEM_CAP_OFFPEAK_PERCENT : REDEEM_CAP_PEAK_PERCENT}%`;
  const maxAmountLabel = `₪${loyalty.maxRedeemableIls.toLocaleString('en-US')}`;
  const balanceLabel = `${loyalty.balanceIls.toLocaleString('en-US')} ${ptsUnit}`;
  const earnLabel = `${loyalty.estimatedEarnIls.toLocaleString('en-US')} ${ptsUnit}`;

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
            <span className="text-xs font-mono tabular-nums text-slate-400">
              <BidiText text={copy.balanceAvailable.replace('{balance}', balanceLabel)} />
            </span>
          </div>

          {loyalty.blockedByOtherOffer ? (
            <p className="text-xs text-amber-300 leading-relaxed">
              <BidiText text={copy.blockedByOtherOffer} />
            </p>
          ) : (
            <div className="space-y-3">
              {loyalty.maxRedeemableIls > 0 && (
                <div className="space-y-1">
                  {showUpgrades && (
                    <p className="text-xs font-semibold text-slate-300">
                      <BidiText text={upgradesCopy.cashModeLabel} />
                    </p>
                  )}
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
                </div>
              )}

              {showUpgrades && (
                <div className="border-t border-slate-800 pt-2.5 space-y-2" data-loyalty-upgrade-choices>
                  <p className="text-xs font-semibold text-slate-300">
                    <BidiText text={upgradesCopy.sectionTitle} />
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {loyalty.availableUpgrades.map((upgrade) => {
                      const isSelected = loyalty.selectedUpgradeId === upgrade.id;
                      const label = labelForUpgrade(upgrade.id, upgradesCopy);
                      return (
                        <Button
                          key={upgrade.id}
                          type="button"
                          variant={isSelected ? 'secondary' : 'outline'}
                          size="sm"
                          aria-pressed={isSelected}
                          onClick={() => loyalty.selectUpgrade(isSelected ? null : upgrade.id)}
                          data-loyalty-upgrade-option={upgrade.id}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />}
                          <span>
                            <BidiText text={label} />
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                  {!loyalty.isOffPeak && (
                    <p className="text-xs text-slate-400 leading-relaxed">
                      <BidiText text={upgradesCopy.offPeakOnlyHint} />
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showEarnPreview && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400" data-loyalty-earn-preview>
          <Award className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            <BidiText
              text={copy.earnPreview.replace('{amount}', earnLabel)}
            />
          </span>
        </p>
      )}
    </div>
  );
}

export function LoyaltyDiscountLine({ discountIls }: { discountIls: number }) {
  if (discountIls <= 0) return null;
  return <LoyaltyDiscountLineContent discountIls={discountIls} />;
}

function LoyaltyDiscountLineContent({ discountIls }: { discountIls: number }) {
  const { language } = useLanguage();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_MEMBER_COPY_EN, loadCrewClubMemberCopy).booking;

  return (
    <div data-loyalty-discount-line className="flex justify-between gap-2 text-emerald-400 font-semibold">
      <span>{copy.discountLineLabel}</span>
      <span className="font-mono tabular-nums shrink-0" dir="ltr">
        -{formatCurrency(discountIls)}
      </span>
    </div>
  );
}
