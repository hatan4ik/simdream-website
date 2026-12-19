'use client';

import Image from 'next/image';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  GIFT_CARD_ART,
  getGiftCardDesign,
  type GiftCardDesignId,
} from '@/lib/catalog/gift-card-designs';
import { GiftDesignSwatchGroup } from './GiftDesignSwatchGroup';

interface GiftCardDesignPickerProps {
  selectedDesignId: GiftCardDesignId;
  onChange: (designId: GiftCardDesignId) => void;
  label: string;
}

/** Apple-style colour choice that loads only the selected, locally served preview asset, shown whole. */
export function GiftCardDesignPicker({
  selectedDesignId,
  onChange,
  label,
}: GiftCardDesignPickerProps) {
  const { t } = useLanguage();
  const selected = getGiftCardDesign(selectedDesignId);

  return (
    <div className="w-full">
      {/* The art is one shared canvas with the whole card centred on it (see GIFT_CARD_ART), so it
          is shown uncropped at its natural proportions on every screen. The name sits beside the
          swatches below; a caption over the card would cover its tagline. */}
      <figure className="relative flex w-full items-center justify-center overflow-clip bg-gradient-to-b from-slate-900 to-slate-950 px-2 pb-1 pt-3 sm:px-5 sm:pb-2 sm:pt-5">
        <Image
          key={selected.id}
          data-gift-card-design-preview={selected.id}
          src={selected.image}
          alt={t.vouchers[selected.nameKey]}
          width={GIFT_CARD_ART.width}
          height={GIFT_CARD_ART.height}
          sizes="(max-width: 1024px) 100vw, 42vw"
          unoptimized
          className="block h-auto w-full max-w-[42rem] drop-shadow-[0_16px_22px_rgba(2,6,23,0.5)]"
        />
        <figcaption className="sr-only">{t.vouchers[selected.nameKey]}</figcaption>
      </figure>

      {/* The seven swatches share the panel width in a grid of 44px-minimum cells. A fixed-width row was
          wider than a phone panel, and focusing its last swatch scrolled the whole panel sideways,
          dragging the card left and cutting its text. */}
      <div className="@container px-5 sm:px-6 pt-3 pb-1">
        {/* Seven columns as soon as seven 44px cells fit the panel (19.25rem); a narrower panel
            wraps five and two instead of leaving one swatch alone on a row. */}
        <GiftDesignSwatchGroup
          selectedId={selected.id}
          onSelect={onChange}
          ariaLabel={label}
          dataAttribute="gift-card"
          size="large"
        />
        <p className="mt-1 min-w-0 text-xs text-slate-300">
          <span className="font-semibold text-white">{t.vouchers[selected.nameKey]}</span>
        </p>
      </div>
    </div>
  );
}
