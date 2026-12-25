'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export interface ManifestLineItemEntry {
  id: string;
  name: string;
  durationMinutes: number;
  priceIls: number;
  isBundled: boolean;
}

interface ManifestLineItemsProps {
  /** Compact card-style breakdown for Express Shop (`StorefrontBuyBox`); default flat rows for `OrderSummary`. */
  compact?: boolean;
  heading?: string;
  missionTitle: string;
  tierDurationLabel: string;
  tierPriceIls: number;
  items: readonly ManifestLineItemEntry[];
  bundledBadgeLabel: string;
  includedInPromoLabel: string;
  formatAddonDuration: (minutes: number) => string;
  sessionUpgradeLabel?: string;
  onRemoveAddon?: (addonId: string) => void;
  formatRemoveAddonAria?: (addonName: string) => string;
  onOpenAddons?: () => void;
  addMoreUpgradesCta?: string;
  discount?: { amountIls: number; label: string; code: string | undefined };
  extraDiscountLines?: ReactNode;
  children?: ReactNode;
}

/** Shared itemized flight manifest breakdown for `OrderSummary` and `StorefrontBuyBox`. */
export function ManifestLineItems({
  compact = false,
  heading,
  missionTitle,
  tierDurationLabel,
  tierPriceIls,
  items,
  bundledBadgeLabel,
  includedInPromoLabel,
  formatAddonDuration,
  sessionUpgradeLabel,
  onRemoveAddon,
  formatRemoveAddonAria,
  onOpenAddons,
  addMoreUpgradesCta,
  discount,
  extraDiscountLines,
  children,
}: ManifestLineItemsProps) {
  return (
    <div className={compact ? 'space-y-2 pt-1 border-t border-slate-800 text-xs' : 'space-y-2.5 pt-4 border-t border-slate-800 text-xs'}>
      {heading && <div className="text-xs text-slate-400 font-medium">{heading}</div>}

      <div className={compact ? 'flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80' : 'flex items-center justify-between gap-2 text-slate-200'}>
        <div className={compact ? 'min-w-0' : 'flex items-center gap-2 min-w-0'}>
          <span className={compact ? 'block font-semibold text-white leading-snug break-words' : 'truncate font-semibold'}>
            {missionTitle}
          </span>
          <bdi
            dir="ltr"
            className={
              compact
                ? 'block text-xs font-mono tabular-nums text-sky-400'
                : 'text-xs font-mono tabular-nums text-sky-400 px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 shrink-0'
            }
          >
            {tierDurationLabel}
          </bdi>
        </div>
        <bdi dir="ltr" className={`font-mono font-semibold tabular-nums shrink-0${compact ? ' text-white' : ''}`}>
          {formatCurrency(tierPriceIls)}
        </bdi>
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          className={compact ? 'flex items-start justify-between gap-2 p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30' : 'flex items-start justify-between gap-2 text-slate-300'}
        >
          <div className={compact ? 'min-w-0 flex-1' : 'flex flex-wrap items-center gap-1.5 min-w-0'}>
            <span className={compact ? 'block font-semibold text-slate-200 leading-snug break-words' : 'leading-snug'}>
              + {item.name}
            </span>
            {compact ? (
              <div className="text-xs text-sky-300">
                {item.isBundled ? bundledBadgeLabel : item.durationMinutes > 0 ? formatAddonDuration(item.durationMinutes) : sessionUpgradeLabel}
              </div>
            ) : item.isBundled ? (
              <span className="text-[10px] font-mono font-bold text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 shrink-0">
                {bundledBadgeLabel}
              </span>
            ) : item.durationMinutes > 0 ? (
              <bdi dir="ltr" className="text-xs font-mono font-semibold tabular-nums text-sky-300 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 shrink-0">
                {formatAddonDuration(item.durationMinutes)}
              </bdi>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.isBundled ? (
              <>
                <bdi dir="ltr" className="font-mono tabular-nums line-through text-slate-400 text-xs">{formatCurrency(item.priceIls)}</bdi>
                <span className={`font-mono text-emerald-400 ${compact ? 'font-bold' : 'font-semibold'}`}>{includedInPromoLabel}</span>
              </>
            ) : (
              <bdi dir="ltr" className="font-mono tabular-nums text-emerald-400 font-semibold">
                {compact ? `+${formatCurrency(item.priceIls)}` : formatCurrency(item.priceIls)}
              </bdi>
            )}
            {onRemoveAddon && (
              <button
                type="button"
                data-remove-addon={compact ? item.id : undefined}
                onClick={() => onRemoveAddon(item.id)}
                aria-label={formatRemoveAddonAria ? formatRemoveAddonAria(item.name) : item.name}
                className={
                  compact
                    ? 'min-h-11 min-w-11 inline-flex items-center justify-center rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors'
                    : 'inline-flex min-h-11 min-w-11 items-center justify-center rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'
                }
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ))}

      {onOpenAddons && addMoreUpgradesCta && (
        <button
          type="button"
          data-open-optional-addons
          onClick={onOpenAddons}
          className="w-full min-h-11 text-start text-xs font-semibold text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          {addMoreUpgradesCta}
        </button>
      )}

      {discount && discount.amountIls > 0 && (
        <div className={`flex justify-between gap-2 text-emerald-400 font-semibold${compact ? ' pt-1' : ''}`}>
          <span>{discount.label} (<bdi dir="ltr">{discount.code}</bdi>)</span>
          <bdi dir="ltr" className="font-mono tabular-nums shrink-0">-{formatCurrency(discount.amountIls)}</bdi>
        </div>
      )}

      {extraDiscountLines}
      {children}
    </div>
  );
}
