import type { FlightAddon, PackageCategory } from '@/types';
import { canAddonFitInSlot, isAddonAllowedForPackage } from '@/lib/scheduler/mission-calculator';
import {
  MAX_MISSION_ADDONS,
  canUpgradedDurationFit,
  countSelectedMissionAddons,
  isMissionAddon,
  resolveUpgradedDurationMinutes,
  type DurationAvailabilitySummary,
} from '@/lib/scheduler/mission-upgrade-promo';

type AddonToggleResult =
  /** Replace the selection with these ids. */
  | { kind: 'set'; ids: string[] }
  /** The add-on would overflow the selected departure window; nothing changes. */
  | { kind: 'no-fit' }
  /** Customer already reached the 2-mission-addon cap; remove one before swapping. */
  | { kind: 'max-mission-addons' };

interface AddonToggleInputs {
  addonId: string;
  selectedAddonIds: readonly string[];
  addons: readonly FlightAddon[];
  baseDurationMinutes?: number;
  packageCategory?: PackageCategory;
  totalDurationMinutes: number;
  maxSlotMinutes: number;
  durationAvailability?: DurationAvailabilitySummary;
}

/** What toggling an add-on does. Removing is always allowed; adding respects the 2-mission cap and departure window. */
export function resolveAddonToggle(inputs: AddonToggleInputs): AddonToggleResult {
  const { addonId, selectedAddonIds, addons } = inputs;
  if (selectedAddonIds.includes(addonId)) {
    return { kind: 'set', ids: selectedAddonIds.filter((id) => id !== addonId) };
  }
  if (inputs.packageCategory && !isAddonAllowedForPackage(addonId, { category: inputs.packageCategory })) {
    return { kind: 'set', ids: [...selectedAddonIds] };
  }
  const addon = addons.find((candidate) => candidate.id === addonId);
  if (addon && isMissionAddon(addon)) {
    const currentMissionCount = countSelectedMissionAddons(selectedAddonIds, addons);
    if (currentMissionCount >= MAX_MISSION_ADDONS) {
      return { kind: 'max-mission-addons' };
    }
    if (inputs.packageCategory === 'recreational' && inputs.baseDurationMinutes !== undefined) {
      const nextDuration = resolveUpgradedDurationMinutes(inputs.baseDurationMinutes, currentMissionCount + 1);
      if (!canUpgradedDurationFit(nextDuration, inputs.maxSlotMinutes, inputs.durationAvailability)) {
        return { kind: 'no-fit' };
      }
      return { kind: 'set', ids: [...selectedAddonIds, addonId] };
    }
    if (!canAddonFitInSlot(addon, inputs.totalDurationMinutes, inputs.maxSlotMinutes)) {
      return { kind: 'no-fit' };
    }
  }
  return { kind: 'set', ids: [...selectedAddonIds, addonId] };
}
