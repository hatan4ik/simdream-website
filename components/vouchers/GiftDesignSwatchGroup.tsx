'use client';

import React, { useRef } from 'react';
import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { GIFT_CARD_DESIGNS, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';

interface GiftDesignSwatchGroupProps {
  selectedId: GiftCardDesignId;
  onSelect: (designId: GiftCardDesignId) => void;
  ariaLabel: string;
  /** Selects the swatch button `data-*` attribute (`data-certificate-design` vs `data-gift-card-design`). */
  dataAttribute: 'certificate' | 'gift-card';
  /** Visual scale/ring density for the certificate control bar vs the digital gift-card preview panel. */
  size?: 'compact' | 'large';
}

/**
 * Shared 7-swatch keyboard-navigated `radiogroup` used by both Flight Gift Certificates and
 * Digital Gift Cards. Uses each design's WCAG-verified `swatchCheckInk` so checkmarks stay
 * legible on both dark and light swatches (`ivory`, `pearl`, `aurora`, `sunset`).
 */
export function GiftDesignSwatchGroup({
  selectedId,
  onSelect,
  ariaLabel,
  dataAttribute,
  size = 'compact',
}: GiftDesignSwatchGroupProps) {
  const { t, isRTL } = useLanguage();
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const chooseAt = (index: number) => {
    const nextIndex = (index + GIFT_CARD_DESIGNS.length) % GIFT_CARD_DESIGNS.length;
    onSelect(GIFT_CARD_DESIGNS[nextIndex].id);
    requestAnimationFrame(() => swatchRefs.current[nextIndex]?.focus());
  };

  const buttonHeightClass = size === 'large' ? 'h-12' : 'h-11';
  const swatchSizeClass = size === 'large' ? 'h-9 w-9' : 'h-8 w-8';
  const unselectedBorderClass =
    size === 'large'
      ? 'border-white/30 hover:border-white/75'
      : 'border-slate-700/60 hover:border-slate-700 ring-1 ring-slate-950/20';

  return (
    <div
      className="grid max-w-[21rem] grid-cols-5 @[19.25rem]:grid-cols-7"
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {GIFT_CARD_DESIGNS.map((design, index) => {
        const isSelected = selectedId === design.id;
        const dataProps =
          dataAttribute === 'certificate'
            ? { 'data-certificate-design': design.id }
            : { 'data-gift-card-design': design.id };

        return (
          <button
            key={design.id}
            ref={(element) => {
              swatchRefs.current[index] = element;
            }}
            {...dataProps}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            aria-label={`${ariaLabel}: ${t.vouchers[design.nameKey]}`}
            title={t.vouchers[design.nameKey]}
            onClick={() => onSelect(design.id)}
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
            className={`relative inline-flex ${buttonHeightClass} w-full items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950`}
          >
            <span
              aria-hidden="true"
              data-gift-swatch-selected={isSelected ? '' : undefined}
              className={`inline-flex ${swatchSizeClass} items-center justify-center rounded-full border-2 transition ${
                isSelected
                  ? 'border-white ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950'
                  : unselectedBorderClass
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
  );
}
