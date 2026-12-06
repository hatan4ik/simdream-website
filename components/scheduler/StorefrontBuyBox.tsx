'use client';

import React from 'react';
import { CreditCard, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PromoBanner } from '@/components/booking/PromoBanner';
import { StorefrontVoucherBox } from '@/components/booking/StorefrontVoucherBox';
import type { BookingVoucher } from '@/components/booking/hooks';
import type { FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { getPackageIdentity, type SchedulerStep1Copy } from '@/lib/scheduler/package-selector-copy';
import type { UpgradePromoCopy } from '@/lib/booking/client';

const FIELD_LABEL_CLS = 'block text-[11px] font-mono uppercase text-slate-300 font-semibold';
const FIELD_INPUT_CLS =
  'max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] min-h-12 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-base text-white focus:outline-none focus:border-amber-400';

export interface StorefrontBuyBoxProps {
  buyBoxFormRef: React.RefObject<HTMLFormElement | null>;
  selectedDate: string;
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  manifest: MissionManifestCalculation;
  stepCopy: SchedulerStep1Copy;
  promoCopy: UpgradePromoCopy;
  onToggleAddon: (addonId: string) => void;
  pilotName: string;
  onChangePilotName: (val: string) => void;
  pilotEmail: string;
  onChangePilotEmail: (val: string) => void;
  pilotPhone: string;
  onChangePilotPhone: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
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
    buyBoxFormRef, selectedDate, selectedPackage, selectedSlot, manifest, stepCopy, promoCopy,
    onToggleAddon, pilotName, onChangePilotName, pilotEmail, onChangePilotEmail, pilotPhone,
    onChangePilotPhone, notes, onChangeNotes, voucher, isSwitchingGrid, isSubmitting, checkoutError,
    onSubmitBooking, accountNotice, subscriptionCheckout, extraFields, agreements, extraDiscountLines,
  } = props;
  const { t, language } = useLanguage();
  const voucherCode = voucher?.voucherCode ?? '';
  const voucherDiscount = voucher?.voucherDiscount ?? 0;
  const isVerifyingVoucher = voucher?.isVerifyingVoucher ?? false;

  const {
    cleanPackageTitle,
    baseDurationMinutes,
    addonsDurationMinutes,
    totalDurationMinutes,
    effectiveEndTime,
    maxAvailableMinutes,
    basePriceIls,
    totalIls,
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
  const effectiveIdentity = getPackageIdentity(effectivePackageId, language, cleanPackageTitle);

  return (
    <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-[var(--site-chrome-offset)] lg:max-h-[calc(100dvh-var(--site-chrome-offset)-var(--consent-banner-offset,0px)-1rem)] lg:overflow-y-auto lg:overscroll-contain lg:scroll-pt-4 space-y-5">
      <form
        ref={buyBoxFormRef}
        id="storefront-buy-box"
        onSubmit={onSubmitBooking}
        className="rounded-2xl border-2 border-amber-500/40 bg-slate-900/95 p-4 sm:p-6 space-y-5 shadow-2xl"
      >
        {/* BUY BOX HEADER: LIVE TOTAL PRICE & DURATION */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-amber-400">
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>FLIGHT DISPATCH BUY BOX</span>
            </div>
            <div className="flex items-baseline gap-2 mt-1 font-mono">
              {manifest.upgradePromo?.isPromoActive && manifest.upgradePromo.savingsIls > 0 && (
                <span className="text-base line-through text-slate-400">
                  {formatCurrency(manifest.upgradePromo.strikeOutAnchorSubtotalIls)}
                </span>
              )}
              <span className="text-3xl font-black text-emerald-400">{formatCurrency(totalIls)}</span>
            </div>
            <div className="text-[11px] font-mono text-slate-400">Includes VAT • Certified Instructor Included</div>
          </div>

          <div className="text-right rtl:text-left bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl">
            <div className="text-[10px] font-mono uppercase text-slate-400">Total Flight</div>
            <div className="text-lg font-black font-mono text-sky-400">{totalDurationMinutes} MIN</div>
            {!manifest.upgradePromo?.isPromoActive && addonsDurationMinutes > 0 && (
              <div className="text-[10px] font-mono text-slate-400">
                {baseDurationMinutes}m + {addonsDurationMinutes}m
              </div>
            )}
          </div>
        </div>

        {manifest.upgradePromo?.isPromoActive && <PromoBanner promo={manifest.upgradePromo} compact />}

        {/* LIVE TELEMETRY & RUNWAY WINDOW */}
        <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs font-mono">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">STATUS:</span>
            {selectedSlot?.available ? (
              <span className="text-emerald-400 font-bold">● In Stock — Cockpit Ready</span>
            ) : (
              <span className="text-amber-400 font-bold">Select a Departure Slot</span>
            )}
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">DATE:</span>
            <span className="text-white font-bold">{formatCalendarDate(selectedDate, language)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">RUNWAY WINDOW:</span>
            <span className="text-sky-400 font-bold" dir="ltr">
              {selectedSlot
                ? `${selectedSlot.startTime} – ${effectiveEndTime || selectedSlot.endTime} IST`
                : '—'}
            </span>
          </div>

          {/* Visual Slot Capacity Meter */}
          {selectedSlot && (
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Slot Time Used: {totalDurationMinutes}m</span>
                <span>Max Window: {maxAvailableMinutes}m</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${slotCapacityPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* INTERACTIVE ITEMIZED CART BREAKDOWN */}
        <div className="space-y-2 pt-1 border-t border-slate-800 text-xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold">
            Selected Flight Manifest ({1 + manifest.selectedAddonItems.length}{' '}
            {manifest.selectedAddonItems.length === 0 ? 'item' : 'items'})
          </div>

          {/* Base Package Line */}
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
            <div className="min-w-0">
              <div className="font-bold text-white truncate">{effectiveIdentity.name}</div>
              <div className="text-[10px] font-mono text-sky-400">
                <bdi dir="ltr">{stepCopy.minutesShort(effectiveMinutes)}</bdi>
              </div>
            </div>
            <span className="font-mono font-bold text-white shrink-0">
              {formatCurrency(
                manifest.upgradePromo?.isPromoActive
                  ? manifest.upgradePromo.effectiveTierPriceIls
                  : basePriceIls
              )}
            </span>
          </div>

          {/* Selected Add-On Lines with 1-Click Remove */}
          {manifest.selectedAddonItems.map((item) => {
            const isBundled = Boolean(
              manifest.upgradePromo?.isPromoActive &&
                manifest.upgradePromo.bundledMissionAddonIds.includes(item.addon.id)
            );
            const bundledMinutes = manifest.upgradePromo?.effectiveDurationMinutes ?? totalDurationMinutes;
            return (
              <div
                key={item.addon.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-200 truncate">+ {item.addon.name}</div>
                  <div className="text-[10px] font-mono text-sky-300">
                    {isBundled
                      ? stepCopy.includedInTier(bundledMinutes)
                      : item.durationMinutes > 0
                        ? `+${item.durationMinutes} min flight time`
                        : 'Session upgrade'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isBundled ? (
                    <span className="flex items-center gap-1.5 font-mono">
                      <span className="line-through text-slate-400 text-[11px]">
                        {formatCurrency(item.priceIls)}
                      </span>
                      <span className="font-bold text-emerald-400">{promoCopy.includedInPromo}</span>
                    </span>
                  ) : (
                    <span className="font-mono font-bold text-emerald-400">
                      {formatCurrency(item.priceIls)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleAddon(item.addon.id)}
                    aria-label={`Remove ${item.addon.name}`}
                    className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {voucherDiscount > 0 && (
            <div className="flex justify-between text-emerald-400 font-semibold px-1 pt-1">
              <span>
                {voucher?.appliedCodeLabel ?? t.booking.voucherDiscount} (
                {voucher?.appliedCodeDisplay || voucherCode})
              </span>
              <span className="font-mono">-{formatCurrency(voucherDiscount)}</span>
            </div>
          )}
          {extraDiscountLines}
        </div>

        {/* EXPRESS PILOT DETAILS FORM (INLINE IN BUY BOX) */}
        <fieldset className="space-y-3 pt-3 border-t border-slate-800">
          <legend className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold mb-1">
            4. Express Captain Manifest
          </legend>

          <div className="space-y-1">
            <label htmlFor="storefront-pilot-name" className={FIELD_LABEL_CLS}>
              {t.booking.pilotName} *
            </label>
            <input
              id="storefront-pilot-name"
              name="pilotName"
              type="text"
              required={!subscriptionCheckout}
              autoComplete="name"
              value={pilotName}
              onChange={(e) => onChangePilotName(e.target.value)}
              placeholder={t.booking.pilotNamePlaceholder}
              className={FIELD_INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <div className="space-y-1">
              <label htmlFor="storefront-pilot-email" className={FIELD_LABEL_CLS}>
                {t.booking.pilotEmail} *
              </label>
              <input
                id="storefront-pilot-email"
                name="pilotEmail"
                type="email"
                required={!subscriptionCheckout}
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={pilotEmail}
                onChange={(e) => onChangePilotEmail(e.target.value)}
                placeholder="captain@example.com"
                className={FIELD_INPUT_CLS}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="storefront-pilot-phone" className={FIELD_LABEL_CLS}>
                {t.booking.pilotPhone} *
              </label>
              <input
                id="storefront-pilot-phone"
                name="pilotPhone"
                type="tel"
                required={!subscriptionCheckout}
                autoComplete="tel"
                value={pilotPhone}
                onChange={(e) => onChangePilotPhone(e.target.value)}
                placeholder="055-507-1307"
                dir="ltr"
                className={`${FIELD_INPUT_CLS} text-left rtl:text-right`}
              />
            </div>
          </div>

          {extraFields}

          <StorefrontVoucherBox voucher={voucher} />

          {/* Special Notes */}
          <div className="space-y-1 pt-1">
            <label htmlFor="storefront-notes" className="block text-[11px] font-mono uppercase text-slate-400">
              {t.booking.specialRequests}
            </label>
            <textarea
              id="storefront-notes"
              name="notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder={t.booking.specialRequestsPlaceholder}
              className="max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] w-full rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </fieldset>

        {agreements}

        {/* AMAZON-STYLE PRIMARY BUY BUTTON */}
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
            className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs leading-relaxed text-sky-100"
          >
            {subscriptionCheckout.notice}
          </div>
        )}
        <Button
          type="submit"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSwitchingGrid || isSubmitting || isVerifyingVoucher}
          className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300"
        >
          <CreditCard className="w-5 h-5" />
          <span>
            {isSubmitting
              ? t.booking.processing
              : subscriptionCheckout?.cta ?? `${t.booking.proceedToPayment} (${formatCurrency(totalIls)})`}
          </span>
        </Button>

        <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-mono">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-center">
            {voucher?.canUseWixNativeCheckout ? t.booking.wixCheckoutNotice : t.booking.secureNotice}
          </span>
        </div>
        {accountNotice && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs text-slate-300 flex flex-col gap-1.5">
            {accountNotice}
          </div>
        )}
      </form>
    </div>
  );
}
