'use client';

import React from 'react';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  GIFT_CARD_PRESETS,
  POPULAR_GIFT_CARD_AMOUNT,
  type GiftFormatMode,
  type VoucherTierOption,
} from '@/components/vouchers/use-voucher-checkout';

export interface VoucherValueStepProps {
  isCardMode: boolean;
  giftMode: GiftFormatMode;
  selectedGiftCardAmount: number;
  selectedCertificateAmount: number;
  voucherTiers: VoucherTierOption[];
  onSelectCardPreset: (amount: number) => void;
  onSelectCertificateTier: (amount: number) => void;
}

/** Step 1 of `/vouchers`: select a Gift Card preset balance or a named Flight Certificate tier. */
export function VoucherValueStep({
  isCardMode,
  giftMode,
  selectedGiftCardAmount,
  selectedCertificateAmount,
  voucherTiers,
  onSelectCardPreset,
  onSelectCertificateTier,
}: VoucherValueStepProps) {
  const { t, isRTL } = useLanguage();

  if (isCardMode) {
    /* Gift Card step 1: a quick-select credit balance. There is no flight-package value picker here. */
    return (
      <div
        data-voucher-section="balance"
        className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 sm:p-8"
      >
        <div className="flex items-center gap-3 mb-6">
          <div data-voucher-step-badge className="w-8 h-8 shrink-0 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 font-bold text-sm">
            1
          </div>
          <div className="min-w-0">
            <h2 id="voucher-card-balance-heading" className="text-lg font-bold text-white">
              {t.vouchers.cardPresetsLabel}
            </h2>
            <p className="text-xs text-slate-400">{t.vouchers.cardPresetsSubtitle}</p>
          </div>
        </div>

        {/* Flexible Gift Card Quick Denominations: one chip per card design; on a phone the odd last chip spans the row. */}
        <div
          role="group"
          aria-labelledby="voucher-card-balance-heading"
          data-gift-card-presets
          className="grid grid-cols-2 sm:grid-cols-4 gap-x-2.5 gap-y-4 pt-2 mb-5"
        >
          {GIFT_CARD_PRESETS.map((preset) => {
            const isPresetSelected = selectedGiftCardAmount === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onSelectCardPreset(preset)}
                aria-pressed={isPresetSelected}
                className={`relative max-sm:last:col-span-2 min-h-11 py-2.5 px-3 rounded-xl border text-center font-mono font-bold text-sm transition-[background-color,border-color,box-shadow,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  isPresetSelected
                    ? 'bg-sky-500/15 border-sky-500 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
                dir="ltr"
              >
                {preset === POPULAR_GIFT_CARD_AMOUNT && (
                  <span
                    data-gift-card-popular
                    className="absolute -top-2.5 end-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-sans font-bold text-xs leading-none tracking-wide uppercase"
                    dir={isRTL ? 'rtl' : 'ltr'}
                  >
                    {t.vouchers.popularBadge}
                  </span>
                )}
                {formatCurrency(preset)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* Certificate step 1: choose a named flight package or a custom value. */
  return (
    <div
      data-voucher-section="value"
      className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 sm:p-8"
    >
      <div className="flex items-center space-x-3 mb-6">
        <div data-voucher-step-badge className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 font-bold text-sm">
          1
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">{t.vouchers.selectTierTitle}</h2>
          <p className="text-xs text-slate-400">{t.vouchers.selectTierSubtitle}</p>
        </div>
      </div>

      {/* Certificate Mission Tiers (Always accessible so buyers can pick a package or switch) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        {voucherTiers.map((tier) => {
          const isSelected =
            giftMode === 'certificate' && selectedCertificateAmount === tier.amount;
          return (
            <button
              type="button"
              key={tier.amount}
              onClick={() => onSelectCertificateTier(tier.amount)}
              aria-pressed={isSelected}
              className={`p-4 rounded-xl border text-left transition-[background-color,border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 relative ${
                isSelected
                  ? 'bg-sky-500/15 border-sky-500 shadow-lg shadow-sky-500/10'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              {tier.popular && (
                <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider">
                  {t.vouchers.popularBadge}
                </span>
              )}
              <div className="text-xl font-extrabold text-white mb-1" dir="ltr">
                {formatCurrency(tier.amount)}
              </div>
              <div className="text-xs text-slate-300 font-medium">{tier.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
