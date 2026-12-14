'use client';

import React, { useMemo, useState } from 'react';
import { Check, CloudLightning, Compass, Globe, HeartHandshake, Layers, Mountain, Plane, Plus, ShieldCheck, Target, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { SlotAdjustmentBanner } from '@/components/booking/SlotAdjustmentBanner';
import { WorldTrioDialog } from '@/components/experiences/WorldTrioDialog';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { WORLD_TRIO_ADDON_IDS } from '@/lib/data/experience-routes-meta';
import { StorefrontAddonCard } from '@/components/scheduler/StorefrontAddonCard';
import type { StorefrontAddonCopy } from '@/components/scheduler/storefront-copy';
import type { StorefrontExpressCopy } from '@/components/scheduler/storefront-express-copy';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import type { DurationAvailability } from '@/lib/scheduler/availability-view-model';
import { canUpgradedDurationFit, previewAddonUpgrade, resolveMissionUpgradePromo } from '@/lib/scheduler/mission-upgrade-promo';
import type { SchedulerStep1Copy } from '@/lib/scheduler/package-selector-copy';
import type { SlotAdjustment, UpgradePromoCopy } from '@/lib/booking/client';

type AddonFilterTab = 'all' | 'world_bundles' | 'cockpit_ops' | 'guest_extras';

export interface QuickComboPreset {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  addonIds: string[];
}

const COCKPIT_OPS_IDS = new Set(['addon-cold-dark', 'addon-xwind-ifr']);

function getAddonIcon(addon: FlightAddon) {
  if (WORLD_TRIO_ADDON_IDS.has(addon.id) || addon.icon === 'Globe') {
    return <Globe className="w-4 h-4 text-sky-400" aria-hidden="true" />;
  }
  if (addon.icon === 'CloudLightning') return <CloudLightning className="w-4 h-4 text-amber-400" aria-hidden="true" />;
  if (addon.icon === 'Compass') return <Mountain className="w-4 h-4 text-rose-400" aria-hidden="true" />;
  if (addon.icon === 'Zap') return <Plane className="w-4 h-4 text-emerald-400" aria-hidden="true" />;
  if (addon.icon === 'Users') return <Users className="w-4 h-4 text-sky-400" aria-hidden="true" />;
  return <Layers className="w-4 h-4 text-sky-400" aria-hidden="true" />;
}

interface StorefrontAddonsSectionProps {
  quickCombos: readonly QuickComboPreset[];
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  slotAdjustment: SlotAdjustment | null;
  durationAvailability: DurationAvailability;
  addons: FlightAddon[];
  selectedAddons: string[];
  onToggleAddon: (addonId: string) => void;
  onSetAddons: (addonIds: string[]) => void;
  manifest: MissionManifestCalculation;
  addonCopy: StorefrontAddonCopy;
  expressCopy?: StorefrontExpressCopy;
  stepCopy: SchedulerStep1Copy;
  promoCopy: UpgradePromoCopy;
  onScrollToSlots: () => void;
}

export function StorefrontAddonsSection({
  quickCombos,
  selectedPackage,
  selectedSlot,
  slotAdjustment,
  durationAvailability,
  addons,
  selectedAddons,
  onToggleAddon,
  onSetAddons,
  manifest,
  addonCopy,
  expressCopy: expressCopyProp,
  stepCopy,
  promoCopy,
  onScrollToSlots,
}: StorefrontAddonsSectionProps) {
  const { express: fallbackExpressCopy } = useBookingSchedulerCopy();
  const expressCopy = expressCopyProp ?? fallbackExpressCopy;
  const [addonFilter, setAddonFilter] = useState<AddonFilterTab>('all');
  const [trioDialog, setTrioDialog] = useState<{ open: boolean; addonId: string | null }>({ open: false, addonId: null });

  const filteredAddons = useMemo(() => {
    if (addonFilter === 'world_bundles') return addons.filter((a) => WORLD_TRIO_ADDON_IDS.has(a.id));
    if (addonFilter === 'cockpit_ops') return addons.filter((a) => COCKPIT_OPS_IDS.has(a.id));
    if (addonFilter === 'guest_extras') return addons.filter((a) => a.id === 'addon-extra-seat');
    return addons;
  }, [addons, addonFilter]);

  const selectedAddonItems = useMemo(
    () => addons.filter((addon) => selectedAddons.includes(addon.id)),
    [addons, selectedAddons]
  );
  const hasSelectedAddons = selectedAddonItems.length > 0;
  const { totalDurationMinutes, maxAvailableMinutes } = manifest;

  if (addons.length === 0) {
    const isTraining = selectedPackage.category === 'training';
    const isFearOfFlying = selectedPackage.category === 'fear_of_flying';
    const bannerIcon = isTraining
      ? <Target className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
      : isFearOfFlying
      ? <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
      : <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    const bannerTitle = isTraining ? addonCopy.noiseFreeTrainingTitle : isFearOfFlying ? addonCopy.noiseFreeFearTitle : addonCopy.noiseFreeDirectTitle;
    const bannerDesc = isTraining ? addonCopy.noiseFreeTrainingDesc : isFearOfFlying ? addonCopy.noiseFreeFearDesc : addonCopy.noiseFreeDirectDesc;
    return (
      /* NOISE-FREE REASSURANCE BANNER FOR SPECIALIZED SESSIONS (PRO TRAINING & FEAR OF FLYING) */
      <div className="p-5 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
          {bannerIcon}
          <span>{bannerTitle}</span>
        </div>
        <p className="text-sm font-medium text-white leading-relaxed">{bannerDesc}</p>
      </div>
    );
  }

  return (
    <>
      <section className="p-5 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400">
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{addonCopy.bundlesEyebrow}</span>
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-white">
              {addonCopy.bundlesTitle}
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {addonCopy.bundlesHint}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {quickCombos.map((combo) => {
            const comboPromo = resolveMissionUpgradePromo({
              pkg: selectedPackage,
              isPrimeTime: selectedSlot?.isPrimeTime,
              selectedAddonIds: combo.addonIds,
              availableAddons: addons,
            });
            const combinedDuration = comboPromo.effectiveDurationMinutes;
            const combinedPrice = comboPromo.promoSubtotalIls;
            const anchorPrice = comboPromo.strikeOutAnchorSubtotalIls;
            const fitsSlot = canUpgradedDurationFit(combinedDuration, maxAvailableMinutes, durationAvailability);
            const tierSoldOutToday = !fitsSlot && combinedDuration <= maxAvailableMinutes;
            const isComboActive =
              combo.addonIds.every((id) => selectedAddons.includes(id)) &&
              selectedAddons.length === combo.addonIds.length;

            return (
              <div
                key={combo.id}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-colors ${
                  isComboActive
                    ? 'border-sky-400 bg-sky-500/15'
                    : fitsSlot
                    ? 'border-slate-800 bg-slate-950/85 hover:border-sky-500/50'
                    : 'border-slate-800/50 bg-slate-950/40'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-mono font-medium tabular-nums px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      {expressCopy.comboBadgeDuration(combo.badge, combinedDuration)}
                    </span>
                    <bdi dir="ltr" className="text-xs font-mono font-semibold tabular-nums text-emerald-400">
                      {comboPromo.discountPercent >= 15
                        ? expressCopy.percentOff(comboPromo.discountPercent)
                        : expressCopy.minutesCompact(combinedDuration)}
                    </bdi>
                  </div>
                  <h3 className="text-sm font-semibold text-white leading-snug">{combo.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{combo.subtitle}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-800/80 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5 text-xs font-mono tabular-nums">
                    <span className="text-slate-400">{expressCopy.comboTotal(combinedDuration)}</span>
                    <span className="flex items-baseline gap-1.5 tabular-nums">
                      {comboPromo.savingsIls > 0 && (
                        <bdi dir="ltr" className="text-xs line-through text-slate-400 tabular-nums">
                          {formatCurrency(anchorPrice)}
                        </bdi>
                      )}
                      <bdi dir="ltr" className="text-base font-bold text-emerald-400 tabular-nums">
                        {formatCurrency(combinedPrice)}
                      </bdi>
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-pressed={isComboActive}
                    disabled={!fitsSlot}
                    onClick={() => onSetAddons(isComboActive ? [] : combo.addonIds)}
                    className={`w-full py-2 px-3 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      !fitsSlot
                        ? 'bg-slate-900 text-amber-400/80 cursor-not-allowed'
                        : isComboActive
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                    }`}
                  >
                    {tierSoldOutToday ? (
                      <span>{expressCopy.noOpenDurationSlotsToday(combinedDuration)}</span>
                    ) : !fitsSlot ? (
                      <span>{expressCopy.needsDurationMaxSlot(combinedDuration, maxAvailableMinutes)}</span>
                    ) : isComboActive ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{expressCopy.comboActiveReset}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="tabular-nums">
                          <BidiText text={expressCopy.applyCombo(formatCurrency(combinedPrice))} />
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: CATEGORIZED ADD-ON MARKETPLACE ("ADD TO FLIGHT CART") */}
      <section
        id="flight-customization"
        className="p-5 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-semibold text-white">
              {addonCopy.customizeTitle}
            </h2>
            <p className="text-xs text-slate-400">
              {promoCopy.storefrontAddonsSubtitle}
            </p>
            <WorldTrioTrigger onOpen={() => setTrioDialog({ open: true, addonId: null })} />
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'all', icon: null, label: `${addonCopy.filterAll} (${addons.length})` },
              { id: 'world_bundles', icon: <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />, label: `${addonCopy.filterWorldBundles} (${addons.filter((a) => WORLD_TRIO_ADDON_IDS.has(a.id)).length})` },
              { id: 'cockpit_ops', icon: <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />, label: `${addonCopy.filterCockpitOps} (${addons.filter((a) => COCKPIT_OPS_IDS.has(a.id)).length})` },
              { id: 'guest_extras', icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />, label: `${addonCopy.filterGuestExtras} (${addons.filter((a) => a.id === 'addon-extra-seat').length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={addonFilter === tab.id}
                onClick={() => setAddonFilter(tab.id as AddonFilterTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  addonFilter === tab.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {hasSelectedAddons && (
          <div
            data-selected-addons
            aria-live="polite"
            className="rounded-xl border border-sky-400/45 bg-sky-500/10 p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="text-xs font-medium text-sky-300">
                  {addonCopy.selectedPlanEyebrow}
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-white">{addonCopy.selectedPlanTitle}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{addonCopy.selectedPlanSubtitle}</p>
              </div>
              <Badge variant="sky" className="shrink-0">
                {selectedAddonItems.length} {addonCopy.selected}
              </Badge>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 list-none p-0 m-0">
              {selectedAddonItems.map((addon) => {
                const isBundled = Boolean(
                  manifest.upgradePromo?.isPromoActive &&
                    manifest.upgradePromo.bundledMissionAddonIds.includes(addon.id)
                );
                return (
                  <li
                    key={addon.id}
                    data-selected-addon={addon.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-sky-400/35 bg-slate-950/70 px-3 py-3"
                  >
                    <div className="min-w-0 flex items-start gap-2">
                      <span className="mt-0.5 shrink-0">{getAddonIcon(addon)}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white leading-snug">{addon.name}</p>
                        {isBundled ? (
                          <p className="text-xs font-mono text-emerald-400">
                            {stepCopy.includedInTier(totalDurationMinutes)}{' '}
                            <span aria-hidden="true">·</span> {promoCopy.includedInPromo}
                          </p>
                        ) : (
                          <p className="text-xs font-mono tabular-nums text-sky-300">
                            {addon.durationMinutes > 0 && (
                              <>
                                <bdi dir="ltr">{expressCopy.plusMinutesLong(addon.durationMinutes)}</bdi>{' '}
                                <span aria-hidden="true">•</span>{' '}
                              </>
                            )}
                            <bdi dir="ltr">+{formatCurrency(addon.priceIls)}</bdi>
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleAddon(addon.id)}
                      aria-label={addonCopy.removeFromSelectedPlan(addon.name)}
                      className="min-h-11 shrink-0 rounded-lg border border-slate-700 px-3 text-xs font-mono font-semibold text-slate-200 transition-colors cursor-pointer hover:border-red-400/70 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      {addonCopy.remove}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <SlotAdjustmentBanner adjustment={slotAdjustment} onChangeTime={onScrollToSlots} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredAddons.map((addon) => {
            const preview = previewAddonUpgrade({
              pkg: selectedPackage,
              isPrimeTime: selectedSlot?.isPrimeTime,
              selectedAddonIds: selectedAddons,
              candidateAddon: addon,
              availableAddons: addons,
              maxSlotMinutes: maxAvailableMinutes,
              durationAvailability,
            });
            const isBundledInActivePromo = Boolean(
              manifest.upgradePromo?.isPromoActive &&
                manifest.upgradePromo.bundledMissionAddonIds.includes(addon.id)
            );

            return (
              <StorefrontAddonCard
                key={addon.id}
                addon={addon}
                icon={getAddonIcon(addon)}
                isWorldBundle={WORLD_TRIO_ADDON_IDS.has(addon.id)}
                hasSelectedAddons={hasSelectedAddons}
                preview={preview}
                isBundledInActivePromo={isBundledInActivePromo}
                maxAvailableMinutes={maxAvailableMinutes}
                selectedStartTime={selectedSlot?.startTime}
                expressCopy={expressCopy}
                promoCopy={promoCopy}
                onToggle={() => onToggleAddon(addon.id)}
                onInspectTrio={
                  WORLD_TRIO_ADDON_IDS.has(addon.id)
                    ? () => setTrioDialog({ open: true, addonId: addon.id })
                    : undefined
                }
              />
            );
          })}
        </div>
      </section>
      <WorldTrioDialog
        open={trioDialog.open}
        initialAddonId={trioDialog.addonId}
        openGuideInNewTab
        onClose={() => setTrioDialog({ open: false, addonId: null })}
      />
    </>
  );
}
