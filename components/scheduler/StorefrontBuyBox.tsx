'use client';

import React from 'react';
import { ShoppingCart, X } from 'lucide-react';
import { CheckoutSubmit } from '@/components/booking/CheckoutSubmit';
import { PilotManifestForm } from '@/components/booking/PilotManifestForm';
import { PromoBanner } from '@/components/booking/PromoBanner';
import { SlotAdjustmentBanner } from '@/components/booking/SlotAdjustmentBanner';
import { VoucherRedeem } from '@/components/booking/VoucherRedeem';
import type { BookingVoucher, PilotDetails } from '@/components/booking/hooks';
import type { FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import type { SchedulerStep1Copy } from '@/lib/scheduler/package-selector-copy';
import type { SlotAdjustment, UpgradePromoCopy } from '@/lib/booking/client';
import type { StorefrontExpressCopy } from './storefront-express-copy';

interface StorefrontBuyBoxProps {
  buyBoxFormRef: React.RefObject<HTMLFormElement | null>;
  selectedDate: string;
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  slotAdjustment?: SlotAdjustment | null;
  onChangeSlotTime?: () => void;
  manifest: MissionManifestCalculation;
  expressCopy?: StorefrontExpressCopy;
  stepCopy: SchedulerStep1Copy;
  promoCopy: UpgradePromoCopy;
  onToggleAddon: (addonId: string) => void;
  onSelectPackage?: (pkg: SimulatorPackage) => void;
  pilot: PilotDetails;
  voucher?: BookingVoucher;
  isSwitchingGrid: boolean;
  isSubmitting: boolean;
  checkoutError?: string;
  onSubmitBooking: (e: React.FormEvent) => void;
  accountNotice?: React.ReactNode;
  subscriptionCheckout?: { notice: string; cta: string };
  extraFields?: React.ReactNode;
  agreements?: React.ReactNode;
  extraDiscountLines?: React.ReactNode;
}

export function StorefrontBuyBox(props: StorefrontBuyBoxProps) {
  const {
    buyBoxFormRef, selectedDate, selectedPackage, selectedSlot, slotAdjustment = null, onChangeSlotTime,
    manifest, stepCopy, promoCopy, onToggleAddon, onSelectPackage, pilot, voucher, isSwitchingGrid, isSubmitting, checkoutError,
    onSubmitBooking, accountNotice, subscriptionCheckout, extraFields, agreements, extraDiscountLines,
  } = props;
  const { t, language } = useLanguage();
  const bookingCopy = useBookingSchedulerCopy();
  const expressCopy = props.expressCopy ?? bookingCopy.express;
  const voucherCode = voucher?.voucherCode ?? '';
  const voucherDiscount = voucher?.voucherDiscount ?? 0;
  const isVerifyingVoucher = voucher?.isVerifyingVoucher ?? false;
  const {
    cleanPackageTitle, baseDurationMinutes, addonsDurationMinutes, totalDurationMinutes,
    effectiveEndTime, maxAvailableMinutes, basePriceIls, totalIls,
  } = manifest;

  const slotCapacityPercent = Math.min(
    100,
    Math.round((totalDurationMinutes / Math.max(maxAvailableMinutes, totalDurationMinutes, 60)) * 100)
  );
  const effectivePackageId = manifest.upgradePromo?.isPromoActive
    ? manifest.upgradePromo.effectivePackageId
    : selectedPackage.id;
  const effectiveMinutes = manifest.upgradePromo?.isPromoActive
    ? manifest.upgradePromo.effectiveDurationMinutes
    : baseDurationMinutes;
  const effectiveIdentity = bookingCopy.getPackageIdentity(effectivePackageId, cleanPackageTitle);

  return (
    <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-[var(--site-chrome-offset)] lg:max-h-[calc(100dvh-var(--site-chrome-offset)-var(--consent-banner-offset,0px)-1rem)] lg:overflow-y-auto lg:overscroll-contain lg:scroll-pt-4 space-y-5">
      <form
        ref={buyBoxFormRef}
        id="storefront-buy-box"
        onSubmit={onSubmitBooking}
        className="rounded-2xl border border-sky-500/30 bg-slate-900/95 p-4 sm:p-6 space-y-5 shadow-xl"
      >
        {/* BUY BOX HEADER: LIVE TOTAL PRICE & DURATION */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400">
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{expressCopy.buyBoxTitle}</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 mt-1 font-mono tabular-nums">
              {manifest.upgradePromo?.isPromoActive && manifest.upgradePromo.savingsIls > 0 && (
                <bdi dir="ltr" className="text-base line-through text-slate-400 tabular-nums">
                  {formatCurrency(manifest.upgradePromo.strikeOutAnchorSubtotalIls)}
                </bdi>
              )}
              <bdi dir="ltr" className="text-3xl font-bold text-emerald-400 tabular-nums">
                {formatCurrency(totalIls)}
              </bdi>
            </div>
            <div className="text-xs text-slate-400">{expressCopy.vatAndInstructor}</div>
          </div>

          <div className="text-end bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl shrink-0">
            <div className="text-xs text-slate-400">{expressCopy.totalFlightLabel}</div>
            <div className="text-lg font-bold font-mono tabular-nums text-sky-400">
              <bdi dir="ltr">{expressCopy.minutesLong(totalDurationMinutes)}</bdi>
            </div>
            {!manifest.upgradePromo?.isPromoActive && addonsDurationMinutes > 0 && (
              <div className="text-xs font-mono tabular-nums text-slate-400">
                <bdi dir="ltr">{expressCopy.durationBreakdown(baseDurationMinutes, addonsDurationMinutes)}</bdi>
              </div>
            )}
          </div>
        </div>

        {manifest.upgradePromo?.isPromoActive && <PromoBanner promo={manifest.upgradePromo} compact />}
        <SlotAdjustmentBanner adjustment={slotAdjustment} onChangeTime={onChangeSlotTime} />

        {/* LIVE TELEMETRY & RUNWAY WINDOW */}
        <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs font-mono">
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-400">{expressCopy.statusLabel}</span>
            {selectedSlot?.available ? (
              <span data-storefront-status="ready" className="text-emerald-400 font-bold">
                {expressCopy.statusReady}
              </span>
            ) : (
              <span className="text-amber-400 font-bold">{expressCopy.statusSelectSlot}</span>
            )}
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-400">{expressCopy.dateLabel}</span>
            <span className="text-white font-bold">{formatCalendarDate(selectedDate, language)}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-400">{expressCopy.runwayWindowLabel}</span>
            <bdi dir="ltr" className="text-sky-400 font-bold">
              {selectedSlot ? `${selectedSlot.startTime} – ${effectiveEndTime || selectedSlot.endTime} IST` : '—'}
            </bdi>
          </div>

          {selectedSlot && (
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="flex justify-between gap-2 text-xs text-slate-400 tabular-nums">
                <span>{expressCopy.slotTimeUsed(totalDurationMinutes)}</span>
                <span>{expressCopy.maxWindow(maxAvailableMinutes)}</span>
              </div>
              <div aria-hidden="true" className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full w-full bg-sky-400 transition-transform duration-300 origin-left rtl:origin-right"
                  style={{ transform: `scaleX(${slotCapacityPercent / 100})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* INTERACTIVE ITEMIZED CART BREAKDOWN */}
        <div className="space-y-2 pt-1 border-t border-slate-800 text-xs">
          <div className="text-xs text-slate-400 font-medium">
            {expressCopy.selectedManifest(1 + manifest.selectedAddonItems.length)}
          </div>

          <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
            <div className="min-w-0">
              <div className="font-semibold text-white leading-snug break-words">{effectiveIdentity.name}</div>
              <div className="text-xs font-mono tabular-nums text-sky-400">
                <bdi dir="ltr">{stepCopy.minutesShort(effectiveMinutes)}</bdi>
              </div>
            </div>
            <bdi dir="ltr" className="font-mono font-semibold tabular-nums text-white shrink-0">
              {formatCurrency(
                manifest.upgradePromo?.isPromoActive
                  ? manifest.upgradePromo.effectiveTierPriceIls
                  : basePriceIls
              )}
            </bdi>
          </div>

          {manifest.selectedAddonItems.map((item) => {
            const isBundled = Boolean(
              manifest.upgradePromo?.isPromoActive &&
                manifest.upgradePromo.bundledMissionAddonIds.includes(item.addon.id)
            );
            const bundledMinutes = manifest.upgradePromo?.effectiveDurationMinutes ?? totalDurationMinutes;
            return (
              <div
                key={item.addon.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-200 leading-snug break-words">+ {item.addon.name}</div>
                  <div className="text-xs text-sky-300">
                    {isBundled
                      ? stepCopy.includedInTier(bundledMinutes)
                      : item.durationMinutes > 0
                        ? expressCopy.addonFlightTime(item.durationMinutes)
                        : expressCopy.sessionUpgrade}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isBundled ? (
                    <span className="flex items-center gap-1.5 font-mono tabular-nums">
                      <bdi dir="ltr" className="line-through text-slate-400 text-xs">
                        {formatCurrency(item.priceIls)}
                      </bdi>
                      <span className="font-bold text-emerald-400">{promoCopy.includedInPromo}</span>
                    </span>
                  ) : (
                    <bdi dir="ltr" className="font-mono font-semibold tabular-nums text-emerald-400">
                      +{formatCurrency(item.priceIls)}
                    </bdi>
                  )}
                  <button
                    type="button"
                    data-remove-addon={item.addon.id}
                    onClick={() => onToggleAddon(item.addon.id)}
                    aria-label={expressCopy.removeAddonAria(item.addon.name)}
                    className="min-h-8 min-w-8 inline-flex items-center justify-center rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}

          {voucherDiscount > 0 && (
            <div className="flex justify-between gap-2 text-emerald-400 font-semibold pt-1">
              <span>
                {voucher?.appliedCodeLabel ?? t.booking.voucherDiscount} (
                <bdi dir="ltr">{voucher?.appliedCodeDisplay || voucherCode}</bdi>)
              </span>
              <bdi dir="ltr" className="font-mono tabular-nums shrink-0">
                -{formatCurrency(voucherDiscount)}
              </bdi>
            </div>
          )}
          {extraDiscountLines}
        </div>

        {/* EXPRESS PILOT DETAILS FORM (SHARED WITH WIZARD) */}
        <PilotManifestForm
          formId="storefront"
          pilot={pilot}
          isWixSubscriptionRedemption={Boolean(subscriptionCheckout)}
          compact
          legend={expressCopy.expressManifestLegend}
          extraFields={extraFields}
          afterExtraFields={
            voucher ? (
              <VoucherRedeem
                formId="storefront"
                inputId="storefront-voucher-code"
                voucher={voucher}
                canUseWixNativeCheckout={voucher.canUseWixNativeCheckout}
                onSwitchPackage={onSelectPackage}
                compact
              />
            ) : null
          }
        />

        {agreements}

        {checkoutError && (
          <div
            id="storefront-checkout-feedback"
            role="alert"
            aria-live="assertive"
            className="rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2.5 text-xs leading-relaxed text-red-200"
          >
            {checkoutError}
          </div>
        )}
        {subscriptionCheckout && (
          <div
            data-wix-subscription-redemption="true"
            className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs leading-relaxed text-slate-200"
          >
            {subscriptionCheckout.notice}
          </div>
        )}
        <CheckoutSubmit
          isSubmitting={isSubmitting}
          disabled={isSwitchingGrid || isVerifyingVoucher}
          totalIls={totalIls}
          canUseWixNativeCheckout={Boolean(voucher?.canUseWixNativeCheckout)}
          subscriptionCheckout={subscriptionCheckout}
        />
        {accountNotice && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs text-slate-300 flex flex-col gap-1.5">
            {accountNotice}
          </div>
        )}
      </form>
    </div>
  );
}
