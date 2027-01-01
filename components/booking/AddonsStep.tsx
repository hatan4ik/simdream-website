'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { Button } from '@/components/ui/Button';
import { WorldTrioDialog } from '@/components/experiences/WorldTrioDialog';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { getWorldRouteByAddonId, isWorldTrioAddonId } from '@/lib/data/experience-routes-meta';
import { formatBookingTemplate, type SlotAdjustment } from '@/lib/booking/client';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { previewAddonUpgrade, type DurationAvailabilitySummary } from '@/lib/scheduler/mission-upgrade-promo';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { AddonCard } from './AddonCard';
import { useStickyBarOffset } from './hooks/use-sticky-bar-offset';
import { IncludedWorldTrioPicker } from './IncludedWorldTrioPicker';
import { SlotAdjustmentBanner } from './SlotAdjustmentBanner';

interface AddonsStepProps {
  /** Unique prefix for element ids (the page's `useId()`). */
  formId: string;
  activePackage: SimulatorPackage;
  addons: FlightAddon[];
  selectedAddonIds: string[];
  selectedSlot: FlightSlot | null;
  slotAdjustment?: SlotAdjustment | null;
  durationAvailability?: DurationAvailabilitySummary;
  manifest: MissionManifestCalculation;
  selectedIncludedRouteId?: string | null;
  onSelectIncludedRoute?: (routeId: string | null) => void;
  onToggleAddon: (addonId: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

/** STEP 2: flight add-ons. Skipped in noise-free PRO and Fear of Flying sessions. */
export function AddonsStep({
  formId,
  activePackage,
  addons,
  selectedAddonIds,
  selectedSlot,
  slotAdjustment = null,
  durationAvailability,
  manifest,
  selectedIncludedRouteId = null,
  onSelectIncludedRoute,
  onToggleAddon,
  onBack,
  onContinue,
}: AddonsStepProps) {
  const { t, isRTL } = useLanguage();
  const stickyBarRef = useStickyBarOffset<HTMLDivElement>();
  const [trioDialog, setTrioDialog] = useState<{ open: boolean; addonId: string | null }>({ open: false, addonId: null });
  const { upgradePromo: promoCopy } = useBookingSchedulerCopy();
  const {
    baseDurationMinutes: baseDuration,
    addonsDurationMinutes: addonsDuration,
    totalDurationMinutes,
    effectiveEndTime,
    maxAvailableMinutes: maxSlotMinutes,
    subtotalIls: subtotal,
    upgradePromo,
  } = manifest;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-2">
        <h1 tabIndex={-1} className="text-3xl font-bold text-white focus:outline-none">{t.booking.step3Title}</h1>
        <p className="text-slate-400 text-sm">
          {t.booking.step3Subtitle}
        </p>
        {addons.some((addon) => isWorldTrioAddonId(addon.id)) && (
          <WorldTrioTrigger onOpen={() => setTrioDialog({ open: true, addonId: null })} />
        )}
      </div>

      <SlotAdjustmentBanner adjustment={slotAdjustment} onChangeTime={onBack} />

      {onSelectIncludedRoute && (
        <IncludedWorldTrioPicker
          effectiveDurationMinutes={totalDurationMinutes}
          selectedRouteId={selectedIncludedRouteId}
          onSelectRoute={onSelectIncludedRoute}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {addons.map((addon) => {
          const preview = previewAddonUpgrade({
            pkg: activePackage,
            isPrimeTime: selectedSlot?.isPrimeTime,
            selectedAddonIds,
            candidateAddon: addon,
            availableAddons: addons,
            maxSlotMinutes,
            durationAvailability,
          });
          const isChecked = preview.isChecked;
          const tierSoldOutToday =
            !isChecked && !preview.fitsSlot && preview.effectiveDurationAfterAdd <= maxSlotMinutes;
          const exceedsSlotWindow =
            !isChecked && !preview.fitsSlot && preview.effectiveDurationAfterAdd > maxSlotMinutes;
          const isBundledInActivePromo = Boolean(
            upgradePromo?.isPromoActive && upgradePromo.bundledMissionAddonIds.includes(addon.id)
          );

          return (
            <AddonCard
              key={addon.id}
              formId={formId}
              addon={addon}
              isChecked={isChecked}
              exceedsSlotWindow={exceedsSlotWindow}
              tierSoldOutToday={tierSoldOutToday}
              maxUpgradesReached={preview.wouldExceedCap}
              upgradePreview={preview}
              isBundledInActivePromo={isBundledInActivePromo}
              maxSlotMinutes={maxSlotMinutes}
              startTime={selectedSlot?.startTime ?? ''}
              onToggle={() => onToggleAddon(addon.id)}
              onInspectTrio={
                isWorldTrioAddonId(addon.id)
                  ? () => setTrioDialog({ open: true, addonId: addon.id })
                  : undefined
              }
              routeMeta={getWorldRouteByAddonId(addon.id)}
            />
          );
        })}
      </div>

      <div ref={stickyBarRef} className="sticky bottom-safe-area-3 z-30 p-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 rounded-2xl border border-slate-800 bg-slate-950/95 backdrop-blur-md shadow-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between gap-2 sm:order-2 sm:ms-auto sm:flex-col sm:items-end sm:gap-0.5">
          <div className="text-xs font-mono text-slate-300 flex flex-wrap items-center gap-1.5 sm:justify-end">
            <span className="text-sky-400 font-bold tabular-nums">
              {totalDurationMinutes} {t.booking.minutesShort}
            </span>
            {upgradePromo?.isPromoActive ? (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                {promoCopy.promoFooterBadge(upgradePromo.effectiveDurationMinutes, upgradePromo.discountPercent)}
              </span>
            ) : addonsDuration > 0 ? (
              <span className="text-slate-400">
                ({formatBookingTemplate(t.booking.baseAndAddons, { base: baseDuration, addons: addonsDuration })})
              </span>
            ) : null}
            {selectedSlot && (
              <span className="text-slate-400 tabular-nums" dir="ltr">
                {' '}• {selectedSlot.startTime}–{effectiveEndTime}
              </span>
            )}
          </div>
          <div className="flex items-baseline justify-end gap-2 font-mono tabular-nums shrink-0">
            {upgradePromo?.isPromoActive && upgradePromo.savingsIls > 0 && (
              <span className="text-xs line-through text-slate-400">
                {formatCurrency(upgradePromo.strikeOutAnchorSubtotalIls)}
              </span>
            )}
            <span className="text-sm sm:text-base font-bold text-emerald-400">
              {formatCurrency(subtotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:contents">
          <Button variant="secondary" onClick={onBack} className="shrink-0 sm:order-1">
            <ChevronLeft className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            <span>{t.booking.back}</span>
          </Button>

          <Button size="lg" onClick={onContinue} className="flex-1 sm:flex-none sm:order-3">
            <span>{t.booking.continueToPilot}</span>
            <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <WorldTrioDialog
        open={trioDialog.open}
        initialAddonId={trioDialog.addonId}
        openGuideInNewTab
        onClose={() => setTrioDialog({ open: false, addonId: null })}
      />
    </div>
  );
}
