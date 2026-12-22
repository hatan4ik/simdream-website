'use client';

import React from 'react';
import { Award, Check, CreditCard, Plane } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { GiftFormatMode } from '@/components/vouchers/use-voucher-checkout';

interface VoucherFormatSwitcherProps {
  giftMode: GiftFormatMode;
  onSelectCertificate: () => void;
  onSelectCard: () => void;
}

/** Flight Gift Certificate vs Flexible Monetary Gift Card format selector for `/gifts`. */
export function VoucherFormatSwitcher({
  giftMode,
  onSelectCertificate,
  onSelectCard,
}: VoucherFormatSwitcherProps) {
  const { t } = useLanguage();

  return (
    <div className="mb-10">
      <div className="text-center mb-5">
        <h2 className="text-lg sm:text-xl font-bold text-white">{t.vouchers.formatSectionTitle}</h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">{t.vouchers.formatSectionSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Option 1: Flight Experience Gift Certificate */}
        <button
          type="button"
          data-testid="gift-type-flight"
          onClick={onSelectCertificate}
          aria-pressed={giftMode === 'certificate'}
          className={`text-start p-6 rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 relative overflow-hidden ${
            giftMode === 'certificate'
              ? 'bg-sky-500/15 border-sky-500'
              : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              {t.vouchers.certOptionBadge}
            </span>
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                giftMode === 'certificate'
                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                  : 'border-slate-700 text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </div>
          <h3 className="text-lg font-bold text-white mb-1.5 flex items-center gap-2">
            <Plane className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{t.vouchers.certOptionTitle}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
            {t.vouchers.certOptionDesc}
          </p>
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.certOptionPerk1}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.certOptionPerk2}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.certOptionPerk3}</span>
            </li>
          </ul>
        </button>

        {/* Option 2: Flexible Monetary Gift Card */}
        <button
          type="button"
          data-testid="gift-type-card"
          onClick={onSelectCard}
          aria-pressed={giftMode === 'card'}
          className={`text-start p-6 rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 relative overflow-hidden ${
            giftMode === 'card'
              ? 'bg-sky-500/15 border-sky-500'
              : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              {t.vouchers.cardOptionBadge}
            </span>
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                giftMode === 'card'
                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                  : 'border-slate-700 text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </div>
          <h3 className="text-lg font-bold text-white mb-1.5 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-orange-400 shrink-0" aria-hidden="true" />
            <span>{t.vouchers.cardOptionTitle}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
            {t.vouchers.cardOptionDesc}
          </p>
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.cardOptionPerk1}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.cardOptionPerk2}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.cardOptionPerk3}</span>
            </li>
          </ul>
        </button>
      </div>
    </div>
  );
}
