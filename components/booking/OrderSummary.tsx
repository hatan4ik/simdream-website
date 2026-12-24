'use client';

import type { ReactNode } from 'react';
import type { FlightAddon, FlightSlot, MissionManifestCalculation } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { formatBookingTemplate } from '@/lib/booking/client';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { israelTimeZoneLabel } from '@/lib/scheduler/israel-clock';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { ManifestLineItems, type ManifestLineItemEntry } from './ManifestLineItems';
import { PromoBanner } from './PromoBanner';

interface OrderSummaryProps {
  packageId?: string;
  manifest: MissionManifestCalculation;
  selectedDate: string;
  selectedSlot: FlightSlot | null;
  selectedAddonIds: string[];
  /** The localized catalog the selected add-on ids are resolved against. */
  addons: FlightAddon[];
  /** Optional handler to remove an add-on directly from the summary. */
  onRemoveAddon?: (addonId: string) => void;
  /** Optional escape hatch for fast-track World Trio buyers who want extra Step-2 upgrades. */
  onOpenAddons?: () => void;
  /** The applied voucher, coupon or gift card, if any. Zero `amountIls` hides the line. */
  discount: { amountIls: number; label: string; code: string | undefined };
  /** The payable total shown to the visitor. The server (or the Wix cart) stays authoritative. */
  totalIls: number;
  /**
   * SEAM for an extra discount line (for example a birthday discount). Rendered right after the
   * voucher line and before the code-entry area, as a row styled like the voucher line
   * (`flex justify-between text-emerald-400 font-semibold`). The component that adds a discount
   * must also lower `totalIls` and the server must recompute it; this slot is display only.
   */
  extraDiscountLines?: ReactNode;
  /** The voucher / gift-card redeem area, shown between the price lines and the totals. */
  redeem: ReactNode;
  /** Card footer: the agreements block and the submit button, in that order. */
  children: ReactNode;
}

/** The order-summary card: package, date and time, itemized price, redeem area, total, then the footer. */
export function OrderSummary({
  packageId,
  manifest,
  selectedDate,
  selectedSlot,
  selectedAddonIds,
  addons,
  onRemoveAddon,
  onOpenAddons,
  discount,
  totalIls,
  extraDiscountLines,
  redeem,
  children,
}: OrderSummaryProps) {
  const { t, language } = useLanguage();
  const { upgradePromo: promoCopy, step1: stepCopy, getPackageIdentity } = useBookingSchedulerCopy();
  const {
    cleanPackageTitle,
    baseDurationMinutes: baseDuration,
    addonsDurationMinutes: addonsDuration,
    totalDurationMinutes,
    effectiveEndTime,
    basePriceIls: basePrice,
    upgradePromo,
  } = manifest;
  const isPromoActive = Boolean(upgradePromo?.isPromoActive);
  const tierDisplayPrice = isPromoActive && upgradePromo ? upgradePromo.effectiveTierPriceIls : basePrice;
  const tierDisplayDuration = isPromoActive && upgradePromo ? upgradePromo.effectiveDurationMinutes : baseDuration;
  const effectivePackageId = isPromoActive && upgradePromo ? upgradePromo.effectivePackageId : (packageId ?? '');
  const missionTitle = effectivePackageId
    ? getPackageIdentity(effectivePackageId, cleanPackageTitle).name
    : cleanPackageTitle;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5 shadow-xl">
      <div className="border-b border-slate-800 pb-4">
        <Badge variant="sky">{t.booking.orderSummary}</Badge>
        <h2 className="text-xl font-bold text-white mt-2">{missionTitle}</h2>
        <div className="flex flex-wrap items-center gap-2 mt-1.5">
          <bdi
            dir="ltr"
            className="text-xs font-mono font-semibold tabular-nums text-sky-400 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30"
          >
            {stepCopy.minutesShort(totalDurationMinutes)}
          </bdi>
          {!isPromoActive && addonsDuration > 0 && (
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {formatBookingTemplate(t.booking.baseAndAddons, { base: baseDuration, addons: addonsDuration })}
            </span>
          )}
        </div>
      </div>

      {upgradePromo?.isPromoActive && <PromoBanner promo={upgradePromo} />}

      <div className="space-y-2 text-xs font-mono text-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-400">{t.bookingSuccess.date}:</span>
          <span className="font-semibold text-white">{formatCalendarDate(selectedDate, language)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t.bookingSuccess.time}:</span>
          <span className="font-semibold tabular-nums text-sky-400" dir="ltr">
            {selectedSlot?.startTime} - {effectiveEndTime || selectedSlot?.endTime} ({stepCopy.minutesShort(totalDurationMinutes)} • {israelTimeZoneLabel(selectedDate)})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t.booking.centerLabel}:</span>
          <span className="text-white">{t.booking.centerAddress}</span>
        </div>
      </div>

      <ManifestLineItems
        missionTitle={missionTitle}
        tierDurationLabel={`${tierDisplayDuration} ${t.booking.minutesShort}`}
        tierPriceIls={tierDisplayPrice}
        items={selectedAddonIds.flatMap((addonId): ManifestLineItemEntry[] => {
          const addon = addons.find((a) => a.id === addonId);
          if (!addon) return [];
          return [
            {
              id: addon.id,
              name: addon.name,
              durationMinutes: addon.durationMinutes || 0,
              priceIls: addon.priceIls,
              isBundled: Boolean(isPromoActive && upgradePromo?.bundledMissionAddonIds.includes(addonId)),
            },
          ];
        })}
        bundledBadgeLabel={stepCopy.includedInTier(tierDisplayDuration)}
        includedInPromoLabel={promoCopy.includedInPromo}
        formatAddonDuration={(minutes) => `+${minutes} ${t.booking.minutesShort}`}
        onRemoveAddon={onRemoveAddon}
        formatRemoveAddonAria={(name) => formatBookingTemplate(t.booking.removeAddonAria, { name })}
        onOpenAddons={onOpenAddons}
        addMoreUpgradesCta={stepCopy.addMoreUpgradesCta}
        discount={discount}
        extraDiscountLines={extraDiscountLines}
      >
        {redeem}

        <div className="pt-3 border-t border-slate-800/80 space-y-2">
          <div className="flex justify-between items-center text-xs font-mono text-slate-300">
            <span>{t.bookingSuccess.duration}:</span>
            <span className="font-semibold tabular-nums text-sky-400">
              {totalDurationMinutes} {t.booking.minutesShort}{' '}
              <bdi dir="ltr">({selectedSlot?.startTime}–{effectiveEndTime || selectedSlot?.endTime})</bdi>
            </span>
          </div>

          <div className="flex justify-between items-baseline">
            <span className="text-sm font-semibold text-white">{t.booking.totalAmount}</span>
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              {isPromoActive && upgradePromo && upgradePromo.savingsIls > 0 && (
                <bdi dir="ltr" className="text-sm line-through text-slate-400 tabular-nums">
                  {formatCurrency(upgradePromo.strikeOutAnchorSubtotalIls)}
                </bdi>
              )}
              <bdi dir="ltr" className="text-2xl font-bold text-emerald-400 tabular-nums">
                {formatCurrency(totalIls)}
              </bdi>
            </div>
          </div>
        </div>
      </ManifestLineItems>

      {children}
    </div>
  );
}
