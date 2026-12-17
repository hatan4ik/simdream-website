'use client';

import React, { useRef } from 'react';
import { Check, EyeOff } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  GIFT_CARD_DESIGNS,
  getCertificateDesign,
  type GiftCardDesignId,
} from '@/lib/catalog/gift-card-designs';

interface CertificateDesignControlsProps {
  selectedDesignId: GiftCardDesignId;
  onSelectDesign: (designId: GiftCardDesignId) => void;
  hidePrice: boolean;
  onToggleHidePrice: (hide: boolean) => void;
}

/**
 * Seven-palette boarding pass colour selector (reusing SimDream's approved Gift Card palettes)
 * paired with the optional "Hide price on certificate" toggle.
 */
export function CertificateDesignControls({
  selectedDesignId,
  onSelectDesign,
  hidePrice,
  onToggleHidePrice,
}: CertificateDesignControlsProps) {
  const { t, isRTL } = useLanguage();
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selected = getCertificateDesign(selectedDesignId);
  const pickerLabel = t.vouchers.certificateDesignLabel;

  const chooseAt = (index: number) => {
    const nextIndex = (index + GIFT_CARD_DESIGNS.length) % GIFT_CARD_DESIGNS.length;
    onSelectDesign(GIFT_CARD_DESIGNS[nextIndex].id);
    requestAnimationFrame(() => swatchRefs.current[nextIndex]?.focus());
  };

  return (
    <div className="mt-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div className="@container flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2">
          <span className="text-xs font-medium text-slate-300">{pickerLabel}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-xs font-semibold text-white">{t.vouchers[selected.nameKey]}</span>
        </div>
        <div
          className="grid max-w-[21rem] grid-cols-5 @[19.25rem]:grid-cols-7"
          role="radiogroup"
          aria-label={pickerLabel}
        >
          {GIFT_CARD_DESIGNS.map((design, index) => {
            const isSelected = selected.id === design.id;
            return (
              <button
                key={design.id}
                ref={(element) => {
                  swatchRefs.current[index] = element;
                }}
                data-certificate-design={design.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected ? 0 : -1}
                aria-label={`${pickerLabel}: ${t.vouchers[design.nameKey]}`}
                title={t.vouchers[design.nameKey]}
                onClick={() => onSelectDesign(design.id)}
                onKeyDown={(event) => {
                  const horizontalStep = isRTL ? -1 : 1;
                  if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    chooseAt(index + horizontalStep);
                  } else if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    chooseAt(index - horizontalStep);
                  } else if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    chooseAt(index + 1);
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    chooseAt(index - 1);
                  } else if (event.key === 'Home') {
                    event.preventDefault();
                    chooseAt(0);
                  } else if (event.key === 'End') {
                    event.preventDefault();
                    chooseAt(GIFT_CARD_DESIGNS.length - 1);
                  }
                }}
                className="relative inline-flex h-11 w-full items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                    isSelected
                      ? 'border-white ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950'
                      : 'border-slate-700/60 hover:border-slate-700 ring-1 ring-slate-950/20'
                  }`}
                  style={{ background: design.swatch }}
                >
                  {isSelected && (
                    <Check
                      className="h-4 w-4 drop-shadow-sm"
                      strokeWidth={3}
                      style={{ color: design.boardingPass.swatchCheckInk }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hide-price toggle for surprise gifting */}
      <label
        htmlFor="voucher-hide-price"
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-slate-950/60 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-200 hover:border-slate-700 transition-colors"
      >
        <input
          id="voucher-hide-price"
          data-testid="gift-hide-price"
          type="checkbox"
          checked={hidePrice}
          onChange={(event) => onToggleHidePrice(event.target.checked)}
          className="h-4 w-4 shrink-0 rounded border-slate-600 accent-sky-500 focus-visible:ring-2 focus-visible:ring-sky-400"
        />
        <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="font-medium leading-snug">{t.vouchers.hidePriceLabel}</span>
      </label>
    </div>
  );
}
