import {
  FlightAddon,
  FlightSlot,
  MissionManifestAddonItem,
  MissionManifestCalculation,
  PackageCategory,
  SimulatorPackage,
} from '@/types';
import { getKantorovichPricing, minutesToTime, timeToMinutes } from './kantorovich-engine';
import {
  MAX_MISSION_ADDONS,
  canUpgradedDurationFit,
  isMissionAddon,
  resolveMissionUpgradePromo,
  resolveUpgradedDurationMinutes,
  type DurationAvailabilitySummary,
} from './mission-upgrade-promo';

const DEFAULT_MAX_SLOT_MINUTES = 180;

/** Professional training and Fear of Flying run a noise-free flow with no add-ons (AGENTS.md section 3). */
export function packageAllowsAddons(pkg: Pick<SimulatorPackage, 'category'>): boolean {
  return pkg.category !== 'training' && pkg.category !== 'fear_of_flying';
}

/**
 * Catalog price of a package at a departure: its prime-time tariff when it defines one
 * and the departure is in prime time, otherwise its standard price. The package registry
 * is authoritative; scheduler slot prices are duration-level and ignore package tiers.
 */
export function packagePriceForSlot(
  pkg: Pick<SimulatorPackage, 'priceIls' | 'primeTimePriceIls'>,
  isPrimeTime: boolean
): number {
  return isPrimeTime && pkg.primeTimePriceIls ? pkg.primeTimePriceIls : pkg.priceIls;
}

/**
 * "From" price for a package card, given the cheapest open departure tariff of its
 * duration. When that tariff exceeds the daytime one, only prime-time departures remain.
 */
export function packageFromPriceIls(
  pkg: Pick<SimulatorPackage, 'durationMinutes' | 'priceIls' | 'primeTimePriceIls'>,
  cheapestDepartureIls?: number
): number {
  const daytimeTariff = getKantorovichPricing(pkg.durationMinutes, 10 * 60, false).dynamicPriceIls;
  return packagePriceForSlot(pkg, Boolean(cheapestDepartureIls && cheapestDepartureIls > daytimeTariff));
}
const DURATION_SUFFIX_REGEX = /\s*\(\d+m(?:\s+Promo)?\)/gi;

/**
 * Strips hardcoded duration suffixes such as "(30m)", "(60m)", or "(45m Promo)"
 * from package titles so the displayed title never contradicts the dynamically
 * expanded total session duration when mission add-ons are selected.
 */
export function sanitizePackageTitle(rawTitle: string): string {
  return rawTitle.replace(DURATION_SUFFIX_REGEX, '').trim();
}

/**
 * Pure helper to add `minutesToAdd` to an `HH:mm` time string.
 */
export function addMinutesToTime(startTime: string, minutesToAdd: number): string {
  if (!startTime || !startTime.includes(':')) return startTime;
  const startMin = timeToMinutes(startTime);
  return minutesToTime(startMin + Math.max(0, minutesToAdd));
}

/**
 * Determines whether a time-extending add-on can fit inside the selected slot's
 * continuous available window (`maxSlotMinutes`) without colliding with the next
 * pilot's booking or facility closing time.
 */
export function canAddonFitInSlot(
  addon: Pick<FlightAddon, 'durationMinutes'>,
  currentTotalDurationMinutes: number,
  maxSlotMinutes: number = DEFAULT_MAX_SLOT_MINUTES
): boolean {
  const addonMinutes = addon.durationMinutes || 0;
  if (addonMinutes <= 0) return true;
  return currentTotalDurationMinutes + addonMinutes <= maxSlotMinutes;
}

/**
 * Prunes any selected time-extending add-ons that would overflow `maxSlotMinutes`
 * (or exceed the 2-mission-addon recreational promotional cap) when a customer
 * switches to a tighter time slot in Step 1.
 */
export function pruneAddonsExceedingSlot(
  selectedAddonIds: readonly string[],
  allAddons: readonly FlightAddon[],
  baseDurationMinutes: number,
  maxSlotMinutes: number = DEFAULT_MAX_SLOT_MINUTES,
  category?: PackageCategory,
  durationAvailability?: DurationAvailabilitySummary
): string[] {
  const uniqueAddonIds = Array.from(new Set(selectedAddonIds));
  if (category === 'recreational') {
    let keptMissionCount = 0;
    const validIds: string[] = [];

    for (const id of uniqueAddonIds) {
      const addon = allAddons.find((a) => a.id === id);
      if (!addon || !isMissionAddon(addon)) {
        validIds.push(id);
        continue;
      }
      if (keptMissionCount >= MAX_MISSION_ADDONS) continue;
      const nextDuration = resolveUpgradedDurationMinutes(baseDurationMinutes, keptMissionCount + 1);
      if (canUpgradedDurationFit(nextDuration, maxSlotMinutes, durationAvailability)) {
        keptMissionCount += 1;
        validIds.push(id);
      }
    }

    return validIds;
  }

  let runningDuration = baseDurationMinutes;
  const validIds: string[] = [];

  for (const id of uniqueAddonIds) {
    const addon = allAddons.find((a) => a.id === id);
    const addonMinutes = addon?.durationMinutes || 0;
    if (runningDuration + addonMinutes <= maxSlotMinutes) {
      runningDuration += addonMinutes;
      validIds.push(id);
    }
  }

  return validIds;
}

export interface CalculateMissionManifestInput {
  pkg: Pick<SimulatorPackage, 'title' | 'durationMinutes' | 'priceIls' | 'primeTimePriceIls'> &
    Partial<Pick<SimulatorPackage, 'id' | 'category'>>;
  slot?: (Pick<FlightSlot, 'startTime' | 'endTime' | 'maxAvailableMinutes'> & Partial<Pick<FlightSlot, 'isPrimeTime'>>) | null;
  selectedAddonIds: readonly string[];
  availableAddons: readonly FlightAddon[];
  voucherDiscountIls?: number;
  fallbackStartTime?: string;
}

/**
 * Canonical Single-Source-of-Truth calculation for Flight Mission duration,
 * start/end time window, itemized add-ons, and pricing across Step 1, Step 2,
 * Step 3 Order Summary, server checkout, and `/book/success` Boarding Pass.
 */
export function calculateMissionManifest(
  input: CalculateMissionManifestInput
): MissionManifestCalculation {
  const {
    pkg,
    slot,
    selectedAddonIds,
    availableAddons,
    voucherDiscountIls = 0,
    fallbackStartTime = '10:00',
  } = input;

  const cleanPackageTitle = sanitizePackageTitle(pkg.title);
  const baseDurationMinutes = pkg.durationMinutes;
  const isPrimeTime = Boolean(slot?.isPrimeTime);
  const basePriceIls = packagePriceForSlot(pkg, isPrimeTime);
  const maxAvailableMinutes = slot?.maxAvailableMinutes ?? DEFAULT_MAX_SLOT_MINUTES;

  const uniqueAddonIds = Array.from(new Set(selectedAddonIds));
  const selectedAddonItems: MissionManifestAddonItem[] = [];
  let rawAddonsDurationMinutes = 0;
  let rawAddonsPriceIls = 0;

  for (const id of uniqueAddonIds) {
    const addon = availableAddons.find((a) => a.id === id);
    if (!addon) continue;
    const dur = addon.durationMinutes || 0;
    rawAddonsDurationMinutes += dur;
    rawAddonsPriceIls += addon.priceIls;
    selectedAddonItems.push({
      addon,
      durationMinutes: dur,
      priceIls: addon.priceIls,
    });
  }

  const upgradePromo = resolveMissionUpgradePromo({
    pkg,
    isPrimeTime,
    selectedAddonIds: uniqueAddonIds,
    availableAddons,
  });

  const totalDurationMinutes = upgradePromo.isPromoActive
    ? upgradePromo.effectiveDurationMinutes
    : baseDurationMinutes + rawAddonsDurationMinutes;
  const addonsDurationMinutes = upgradePromo.isPromoActive
    ? Math.max(0, totalDurationMinutes - baseDurationMinutes)
    : rawAddonsDurationMinutes;

  const startTime = slot?.startTime || fallbackStartTime;
  const effectiveEndTime = addMinutesToTime(startTime, totalDurationMinutes);

  const subtotalIls = upgradePromo.isPromoActive
    ? upgradePromo.promoSubtotalIls
    : basePriceIls + rawAddonsPriceIls;
  const addonsPriceIls = upgradePromo.isPromoActive
    ? Math.max(0, subtotalIls - basePriceIls)
    : rawAddonsPriceIls;

  const boundedDiscountIls = Math.min(Math.max(0, voucherDiscountIls), subtotalIls);
  const totalIls = Math.max(0, subtotalIls - boundedDiscountIls);

  return {
    cleanPackageTitle,
    baseDurationMinutes,
    addonsDurationMinutes,
    totalDurationMinutes,
    startTime,
    effectiveEndTime,
    maxAvailableMinutes,
    basePriceIls,
    addonsPriceIls,
    subtotalIls,
    discountIls: boundedDiscountIls,
    totalIls,
    selectedAddonItems,
    ...(upgradePromo.isPromoActive ? { upgradePromo } : {}),
  };
}
