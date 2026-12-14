'use client';

import type { AddonUpgradePreview } from '@/lib/scheduler/mission-upgrade-promo';
import type { UpgradePromoCopy } from '@/lib/booking/client';
import { formatCurrency } from '@/lib/utils';

type PreviewPromo = AddonUpgradePreview['previewPromo'];

interface AddonCardPromoState {
  isTierSoldOutToday: boolean;
  isDisabled: boolean;
  showPromoCallout: boolean;
  promo: PreviewPromo | undefined;
}

export function resolveAddonCardPromoState({
  isChecked,
  isMissionModule,
  exceedsSlotWindow,
  tierSoldOutToday = false,
  maxUpgradesReached = false,
  maxSlotMinutes,
  upgradePreview,
}: {
  isChecked: boolean;
  isMissionModule: boolean;
  exceedsSlotWindow: boolean;
  tierSoldOutToday?: boolean;
  maxUpgradesReached?: boolean;
  maxSlotMinutes: number;
  upgradePreview?: AddonUpgradePreview;
}): AddonCardPromoState {
  const isTierSoldOutToday =
    tierSoldOutToday ||
    (!isChecked &&
      exceedsSlotWindow &&
      Boolean(upgradePreview && upgradePreview.effectiveDurationAfterAdd <= maxSlotMinutes));
  const isDisabled = exceedsSlotWindow || isTierSoldOutToday || maxUpgradesReached;
  const promo = upgradePreview?.previewPromo;
  const showPromoCallout =
    !isChecked &&
    !isDisabled &&
    isMissionModule &&
    Boolean(promo?.isPromoActive && promo.savingsIls > 0);
  return { isTierSoldOutToday, isDisabled, showPromoCallout, promo };
}

export function AddonPromoCallout({
  addonId,
  promo,
  promoCopy,
}: {
  addonId: string;
  promo: PreviewPromo;
  promoCopy: UpgradePromoCopy;
}) {
  return (
    <div
      data-addon-promo-callout={addonId}
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-mono"
    >
      <span className="font-semibold text-emerald-400">
        {promo.discountPercent >= 15
          ? promoCopy.percentOffTierBadge(promo.discountPercent, promo.effectiveDurationMinutes)
          : promoCopy.promoUpgradeBadge(promo.effectiveDurationMinutes)}
      </span>
      <span className="flex items-center gap-1.5 tabular-nums">
        <bdi dir="ltr" className="line-through text-slate-400 tabular-nums">
          {formatCurrency(promo.strikeOutAnchorSubtotalIls)}
        </bdi>
        <bdi dir="ltr" className="font-bold text-emerald-400 tabular-nums">
          {formatCurrency(promo.promoSubtotalIls)}
        </bdi>
      </span>
    </div>
  );
}
