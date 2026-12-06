'use client';

import React from 'react';
import { Sparkles, Users } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { BrandMark } from '@/components/brand/BrandLogo';
import { GiftCardDesignPicker } from '@/components/vouchers/GiftCardDesignPicker';
import type { GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import type { GiftFormatMode, VoucherTierOption } from '@/components/vouchers/use-voucher-checkout';

export interface VoucherLivePreviewProps {
  giftMode: GiftFormatMode;
  activeAmount: number;
  activeTierObj: VoucherTierOption | undefined;
  giftCardDesignId: GiftCardDesignId;
  onSelectGiftCardDesign: (designId: GiftCardDesignId) => void;
  recipientName: string;
  senderName: string;
  personalMessage: string;
}

/** Live boarding-pass flight certificate preview and live monetary gift card preview for `/vouchers`. */
export function VoucherLivePreview({
  giftMode,
  activeAmount,
  activeTierObj,
  giftCardDesignId,
  onSelectGiftCardDesign,
  recipientName,
  senderName,
  personalMessage,
}: VoucherLivePreviewProps) {
  const { t } = useLanguage();

  return (
    /* Live preview: beside the form on desktop (right column, sticky), between step 1 and step 2 on phones. */
    <div data-voucher-preview className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-5 lg:self-start lg:sticky lg:top-24">
      <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3 flex items-center space-x-2">
        <Sparkles className="w-4 h-4 text-amber-400" />
        <span>
          {giftMode === 'certificate' ? t.vouchers.livePreviewTitle : t.vouchers.cardPreviewTitle}
        </span>
      </div>

      {giftMode === 'certificate' ? (
        /* Official Boarding Pass Gift Certificate Preview */
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 border-2 border-sky-500/40 shadow-2xl shadow-sky-500/10 overflow-hidden relative">
          {/* Top Header */}
          <div className="bg-gradient-to-r from-sky-600 to-sky-500 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-950/90 flex items-center justify-center">
                <BrandMark className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black tracking-wider text-slate-950 uppercase">
                  {t.vouchers.officialVoucher}
                </div>
                <div className="text-[10px] font-mono text-slate-900 font-semibold" dir="ltr">
                  BOEING 737-8 MAX • GERSHON SHATZ 36 TLV
                </div>
              </div>
            </div>
            <div className="text-right" dir="ltr">
              <div className="text-[10px] font-mono uppercase text-slate-900 font-semibold">BOARDING PASS</div>
              <div className="text-xs font-mono font-bold text-slate-950">SD-VOUCH-PREVIEW</div>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            {/* Mission Package Banner */}
            <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono uppercase text-sky-400 tracking-wider">
                  {t.vouchers.missionPackageLabel}
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {activeTierObj ? activeTierObj.label : t.vouchers.tier2Label}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/80 border border-slate-700 text-[10px] font-mono text-slate-300 shrink-0">
                <Users className="w-3 h-3 text-sky-400" />
                {t.vouchers.observersIncluded}
              </span>
            </div>

            <div className="flex justify-between items-start border-b border-slate-800 pb-4">
              <div>
                <div className="text-[10px] font-mono uppercase text-slate-400">{t.vouchers.passenger}</div>
                <div className="text-xl font-extrabold text-white mt-0.5">
                  {recipientName || t.vouchers.previewSampleRecipient}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {t.vouchers.giftFrom}: <span className="text-slate-200 font-medium">{senderName || t.vouchers.previewSampleSender}</span>
                </div>
                {(!recipientName || !senderName) && (
                  <p data-voucher-preview-sample className="mt-1.5 text-[11px] text-amber-300">
                    {t.vouchers.previewSampleLabel}
                  </p>
                )}
              </div>
              <div className="text-right">
                <div className="text-[10px] font-mono uppercase text-slate-400">{t.vouchers.voucherValue}</div>
                <div className="text-2xl font-black text-sky-400 mt-0.5" dir="ltr">
                  {formatCurrency(activeAmount)}
                </div>
              </div>
            </div>

            {/* Personal Greeting */}
            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 italic text-slate-300 text-xs leading-relaxed">
              &ldquo;{personalMessage || t.vouchers.defaultMessage}&rdquo;
            </div>

            {/* Flight Specs Footer */}
            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/60">
                <div className="text-[10px] font-mono text-slate-400 uppercase">{t.vouchers.aircraftModel}</div>
                <div className="text-xs font-bold text-white mt-0.5" dir="ltr">
                  B737-8 MAX
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/60">
                <div className="text-[10px] font-mono text-slate-400 uppercase">SEAT</div>
                <div className="text-xs font-bold text-sky-400 mt-0.5" dir="ltr">
                  1A (CAPTAIN)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/60">
                <div className="text-[10px] font-mono text-slate-400 uppercase">{t.vouchers.validity}</div>
                <div className="text-xs font-bold text-emerald-400 mt-0.5">{t.vouchers.validityPeriod}</div>
              </div>
            </div>
          </div>

          {/* Bottom Tear Strip */}
          <div className="px-6 py-3 bg-slate-950 border-t border-dashed border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{t.vouchers.validFlightCenter}</span>
            <span className="text-sky-400" dir="ltr">
              www.simdream.co.il
            </span>
          </div>
        </div>
      ) : (
        /* Flexible Monetary Gift Card Preview */
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-orange-500/40 shadow-2xl shadow-orange-500/10 overflow-clip relative">
          <GiftCardDesignPicker
            selectedDesignId={giftCardDesignId}
            onChange={onSelectGiftCardDesign}
            label={t.vouchers.cardDesignLabel}
          />

          <div className="p-5 sm:p-6 pt-2 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center">
                  <BrandMark className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black tracking-wider text-orange-400 uppercase font-mono">
                    {t.vouchers.officialGiftCard}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    SIM DREAM TEL AVIV • 737 MAX
                  </div>
                </div>
              </div>
              {/* Metallic EMV Chip Aesthetic */}
              <div className="w-11 h-8 shrink-0 rounded-md bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 border border-amber-200/60 shadow-inner flex items-center justify-center">
                <div className="w-7 h-5 rounded-sm border border-slate-950/30" />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-300">
                  {t.vouchers.creditBalanceLabel}
                </div>
                <div data-gift-card-credit className="text-3xl sm:text-4xl font-black text-white mt-1" dir="ltr">
                  {formatCurrency(activeAmount)}
                </div>
              </div>
              <div className="text-right" dir="ltr">
                <div className="text-[10px] font-mono uppercase text-sky-400">MULTI-USE CREDIT</div>
                <div className="text-xs font-mono font-bold text-slate-300 mt-1">SD-VOUCH-CARD</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="text-[10px] font-mono uppercase text-slate-400">{t.vouchers.passenger}</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {recipientName || t.vouchers.previewSampleRecipient}
                </div>
                {(!recipientName || !senderName) && (
                  <p data-voucher-preview-sample className="mt-1 text-[11px] text-amber-300">
                    {t.vouchers.previewSampleLabel}
                  </p>
                )}
              </div>
              <div className="text-end">
                <div className="text-[10px] font-mono uppercase text-slate-400">{t.vouchers.giftFrom}</div>
                <div className="text-base font-bold text-slate-200 mt-0.5">{senderName || t.vouchers.previewSampleSender}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 italic text-slate-300 text-xs leading-relaxed">
              &ldquo;{personalMessage || t.vouchers.defaultMessage}&rdquo;
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>{t.vouchers.cardRedeemableNote}</span>
              <span className="text-emerald-400 font-mono font-semibold shrink-0 ms-2">
                {t.vouchers.validityPeriod}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
