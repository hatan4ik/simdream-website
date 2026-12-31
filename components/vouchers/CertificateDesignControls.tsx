'use client';

import React from 'react';
import { EyeOff } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { resolveCertificateConceptCopy } from '@/lib/catalog/certificate-concepts-copy';
import { getCertificateDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import { GiftDesignSwatchGroup } from './GiftDesignSwatchGroup';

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
  const { t, language } = useLanguage();
  const selected = getCertificateDesign(selectedDesignId);
  const conceptName = resolveCertificateConceptCopy(language).names[selected.id];
  const pickerLabel = t.vouchers.certificateDesignLabel;

  return (
    <div className="mt-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div className="@container flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2">
          <span className="text-xs font-medium text-slate-300">{pickerLabel}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-xs font-semibold text-white">{t.vouchers[selected.nameKey]}</span>
          <span aria-hidden="true" className="text-slate-600">—</span>
          <span className="text-xs font-medium text-sky-300">{conceptName}</span>
        </div>
        <GiftDesignSwatchGroup
          selectedId={selected.id}
          onSelect={onSelectDesign}
          ariaLabel={pickerLabel}
          dataAttribute="certificate"
          size="compact"
        />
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
