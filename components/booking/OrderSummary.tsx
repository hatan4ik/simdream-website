'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { FlightAddon, FlightSlot, MissionManifestCalculation } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { formatBookingTemplate } from '@/lib/booking/client';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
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
            {selectedSlot?.startTime} - {effectiveEndTime || selectedSlot?.endTime} ({totalDurationMinutes}m • IST)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t.booking.centerLabel}:</span>
          <span className="text-white">{t.booking.centerAddress}</span>
        </div>
      </div>

      <div className="space-y-2.5 pt-4 border-t border-slate-800 text-xs">
        <div className="flex items-center justify-between gap-2 text-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-semibold">{missionTitle}</span>
            <bdi
              dir="ltr"
              className="text-xs font-mono tabular-nums text-sky-400 px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 shrink-0"
            >
              {tierDisplayDuration} {t.booking.minutesShort}
            </bdi>
          </div>
          <span className="font-mono font-semibold tabular-nums shrink-0">{formatCurrency(tierDisplayPrice)}</span>
        </div>

        {selectedAddonIds.map((addonId) => {
          const addon = addons.find((a) => a.id === addonId);
          if (!addon) return null;
          const addonMin = addon.durationMinutes || 0;
          const isBundled = Boolean(isPromoActive && upgradePromo?.bundledMissionAddonIds.includes(addonId));
          return (
            <div key={addonId} className="flex items-start justify-between gap-2 text-slate-300">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="leading-snug">+ {addon.name}</span>
                {isBundled ? (
                  <span className="text-[10px] font-mono font-bold text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 shrink-0">
                    {stepCopy.includedInTier(tierDisplayDuration)}
                  </span>
                ) : addonMin > 0 ? (
                  <span className="text-xs font-mono font-semibold tabular-nums text-sky-300 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 shrink-0">
                    +{addonMin} {t.booking.minutesShort}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isBundled ? (
                  <>
                    <span className="font-mono tabular-nums line-through text-slate-400 text-xs">
                      {formatCurrency(addon.priceIls)}
                    </span>
                    <span className="font-mono text-emerald-400 font-semibold">
                      {promoCopy.includedInPromo}
                    </span>
                  </>
                ) : (
                  <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                    {formatCurrency(addon.priceIls)}
                  </span>
                )}
                {onRemoveAddon && (
                  <button
                    type="button"
                    onClick={() => onRemoveAddon(addonId)}
                    aria-label={formatBookingTemplate(t.booking.removeAddonAria, { name: addon.name })}
                    className="inline-flex min-h-6 min-w-6 items-center justify-center p-1.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {onOpenAddons && (
          <button
            type="button"
            data-open-optional-addons
            onClick={onOpenAddons}
            className="w-full text-start text-[11px] font-semibold text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline pt-1 cursor-pointer"
          >
            {stepCopy.addMoreUpgradesCta}
          </button>
        )}

        {discount.amountIls > 0 && (
          <div className="flex justify-between text-emerald-400 font-semibold">
            <span>{discount.label} ({discount.code})</span>
            <span className="font-mono tabular-nums">-{formatCurrency(discount.amountIls)}</span>
          </div>
        )}

        {extraDiscountLines}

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
                <span className="text-sm line-through text-slate-400 tabular-nums">
                  {formatCurrency(upgradePromo.strikeOutAnchorSubtotalIls)}
                </span>
              )}
              <span className="text-2xl font-bold text-emerald-400 tabular-nums">
                {formatCurrency(totalIls)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}
