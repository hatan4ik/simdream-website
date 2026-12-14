'use client';

import type { ReactNode } from 'react';
import { Check, Plus } from 'lucide-react';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { AddonPromoCallout, resolveAddonCardPromoState } from '@/components/booking/AddonPromoCallout';
import type { FlightAddon } from '@/types';
import type { AddonUpgradePreview } from '@/lib/scheduler/mission-upgrade-promo';
import type { UpgradePromoCopy } from '@/lib/booking/client';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';
import { formatCurrency } from '@/lib/utils';
import type { StorefrontExpressCopy } from './storefront-express-copy';

interface StorefrontAddonCardProps {
  addon: FlightAddon;
  icon: ReactNode;
  isWorldBundle: boolean;
  hasSelectedAddons: boolean;
  preview: AddonUpgradePreview;
  isBundledInActivePromo: boolean;
  maxAvailableMinutes: number;
  selectedStartTime?: string;
  expressCopy?: StorefrontExpressCopy;
  promoCopy: UpgradePromoCopy;
  onToggle: () => void;
  onInspectTrio?: () => void;
}

/** Express Shop add-on marketplace card with promotional tier bump-up callout and max-2 cap guard. */
export function StorefrontAddonCard({
  addon,
  icon,
  isWorldBundle,
  hasSelectedAddons,
  preview,
  isBundledInActivePromo,
  maxAvailableMinutes,
  selectedStartTime,
  expressCopy: expressCopyProp,
  promoCopy,
  onToggle,
  onInspectTrio,
}: StorefrontAddonCardProps) {
  const { express: fallbackExpressCopy } = useBookingSchedulerCopyForLanguage('en');
  const expressCopy = expressCopyProp ?? fallbackExpressCopy;
  const { isChecked, fitsSlot, wouldExceedCap } = preview;
  const addonMin = addon.durationMinutes;
  const { isTierSoldOutToday: tierSoldOutToday, isDisabled, showPromoCallout, promo } = resolveAddonCardPromoState({
    isChecked,
    isMissionModule: preview.isMission,
    exceedsSlotWindow: !fitsSlot,
    maxUpgradesReached: wouldExceedCap,
    maxSlotMinutes: maxAvailableMinutes,
    upgradePreview: preview,
  });

  return (
    <div
      data-addon-card={addon.id}
      data-addon-selected={isChecked ? 'true' : 'false'}
      data-addon-deemphasized={!isChecked && hasSelectedAddons ? 'true' : 'false'}
      className={`p-4 sm:p-5 rounded-xl border transition-colors flex flex-col justify-between ${
        isDisabled
          ? 'border-slate-800/50 bg-slate-950/40'
          : isChecked
          ? 'border-sky-400 bg-sky-500/10 ring-1 ring-sky-400/40'
          : hasSelectedAddons
          ? 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
          : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {icon}
            <span className="text-xs font-medium text-slate-400">
              {isWorldBundle
                ? expressCopy.worldTrioRoute
                : addonMin > 0
                ? expressCopy.cockpitModule
                : expressCopy.guestExtra}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {addonMin > 0 && (
              <span className="text-xs font-mono font-semibold tabular-nums text-sky-300 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30">
                <bdi dir="ltr">{expressCopy.plusMinutesLong(addonMin)}</bdi>
              </span>
            )}
            {isChecked && isBundledInActivePromo ? (
              <span className="text-xs font-mono font-semibold text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30">
                {promoCopy.includedInPromo}
              </span>
            ) : (
              <span className="text-sm font-mono font-bold tabular-nums text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                <bdi dir="ltr">+{formatCurrency(addon.priceIls)}</bdi>
              </span>
            )}
          </div>
        </div>

        <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">{addon.name}</h3>
        <p className="text-xs text-slate-300 leading-relaxed">{addon.description}</p>
        {isWorldBundle && onInspectTrio && (
          <WorldTrioTrigger addonId={addon.id} onOpen={onInspectTrio} />
        )}

        {showPromoCallout && promo && (
          <AddonPromoCallout addonId={addon.id} promo={promo} promoCopy={promoCopy} />
        )}
      </div>

      <div className="pt-4 mt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
        {wouldExceedCap ? (
          <span className="text-xs font-mono text-amber-300 leading-snug">
            {promoCopy.maxUpgradesReached}
          </span>
        ) : tierSoldOutToday ? (
          <span className="text-xs font-mono text-amber-400">
            {expressCopy.noOpenDurationSlotsToday(preview.effectiveDurationAfterAdd)}
          </span>
        ) : !fitsSlot ? (
          <span className="text-xs font-mono text-amber-400">
            {expressCopy.exceedsSlotWindow(maxAvailableMinutes, selectedStartTime)}
          </span>
        ) : (
          <span className="text-xs font-mono text-slate-400">
            {addonMin > 0 ? expressCopy.extendsFlightBy(addonMin) : expressCopy.includedDuringSession}
          </span>
        )}

        <button
          type="button"
          disabled={isDisabled}
          onClick={onToggle}
          aria-pressed={isChecked}
          className={`min-h-11 px-3.5 py-2 rounded-lg font-mono text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            isDisabled
              ? 'bg-slate-900 text-slate-400 opacity-60 cursor-not-allowed'
              : isChecked
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
          }`}
        >
          {isChecked ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{expressCopy.addedToFlight}</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{expressCopy.addToFlight}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
