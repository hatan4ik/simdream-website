import { weekdayOf } from '@/lib/scheduler/israel-clock';
import { isCalendarDate } from '@/lib/utils';

/**
 * SimDream Crew Club — authoritative pure loyalty & referral rules.
 *
 * Source of truth: `docs/LOYALTY_PROGRAM_SPEC.md` (Rev 2, owner-approved).
 * Zero I/O, client-safe, deterministic. All checkout/server settlement enforces
 * these exact constants and bounds server-side.
 */

/** Option 1 ("1 ₪ Spent = 1 Flight Point") earn rate. */
export const POINTS_PER_ILS_SPENT = 1;
/** Direct checkout redemption ratio: 10 Flight Points = ₪1 off at /book checkout. */
export const DIRECT_REDEEM_POINTS_PER_ILS = 10;
export const CURRENCY_BONUS_DAYS = 90;
export const CURRENCY_BONUS_MULTIPLIER = 2;
export const RANK_ROLLING_MONTHS = 24;

export const REDEEM_MIN_ILS = 25;
export const REDEEM_MIN_POINTS = REDEEM_MIN_ILS * DIRECT_REDEEM_POINTS_PER_ILS;
export const REDEEM_CAP_PEAK_PERCENT = 30;
export const REDEEM_CAP_OFFPEAK_PERCENT = 50;
export const REDEEM_MAX_SINGLE_FLIGHT_ILS = 300;
export const REDEEM_MAX_PLAN_ILS = 800;

export const PROMOCODE_CONVERSION_TIERS = [50, 100, 150, 200] as const;
export const PROMOCODE_MIN_ORDER_ILS = 450;
export const PLAN_VOUCHER_CONVERSION_TIERS = [200, 400, 650, 800] as const;
export const PLAN_VOUCHER_MIN_ORDER_ILS = 2500;
export const FRIEND_GIFTCARD_CONVERSION_ILS = 200;
export const FRIEND_GIFTCARD_CONVERSION_POINTS = 2200;
/** Unlimited conversions: 0 disables any per-period cooldown between ₪200 Friend Gift Cards. */
export const FRIEND_GIFTCARD_COOLDOWN_DAYS = 0;

export const ENGAGEMENT_SIGNUP_POINTS = 50;
export const ENGAGEMENT_SOCIAL_FOLLOW_POINTS = 50;

export const SOCIAL_FOLLOW_CHANNELS = ['instagram', 'facebook', 'youtube'] as const;
export type SocialFollowChannel = (typeof SOCIAL_FOLLOW_CHANNELS)[number];

export function isSocialFollowChannel(value: unknown): value is SocialFollowChannel {
  return typeof value === 'string' && (SOCIAL_FOLLOW_CHANNELS as readonly string[]).includes(value);
}

export function formatSocialFollowTag(channel: SocialFollowChannel): string {
  return `[social-follow:${channel}]`;
}

/** Extracts social channels already credited in a member's loyalty ledger (zero extra API calls). */
export function extractClaimedSocialChannels(
  transactions: ReadonlyArray<{ description?: string }>
): SocialFollowChannel[] {
  const claimed = new Set<SocialFollowChannel>();
  for (const tx of transactions) {
    const desc = tx.description ?? '';
    for (const channel of SOCIAL_FOLLOW_CHANNELS) {
      if (desc.includes(formatSocialFollowTag(channel))) claimed.add(channel);
    }
  }
  return SOCIAL_FOLLOW_CHANNELS.filter((channel) => claimed.has(channel));
}

export const WINGMAN_FRIEND_PROMO_ILS = 50;
export const WINGMAN_REFERRER_GIFTCARD_ILS = 100;
export const WINGMAN_REFERRAL_MIN_DURATION_MINUTES = 60;
export const WINGMAN_SETTLEMENT_DELAY_HOURS = 24;
export const WINGMAN_ANNUAL_CAP = 1000;

export const WELCOME_JUMPSEAT_MIN_ORDER_ILS = 690;

export type CrewRankId = 'cadet' | 'first_officer' | 'captain' | 'fleet_captain';

export const ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK: Record<CrewRankId, number> = {
  cadet: 150,
  first_officer: 250,
  captain: 400,
  fleet_captain: 600,
};

export interface TierVoucherSpec {
  pointsCost: number;
  amountIls: number;
}

export const FLIGHT_VOUCHER_BY_RANK: Record<CrewRankId, TierVoucherSpec> = {
  cadet: { pointsCost: 600, amountIls: 50 },
  first_officer: { pointsCost: 1000, amountIls: 100 },
  captain: { pointsCost: 1400, amountIls: 150 },
  fleet_captain: { pointsCost: 1800, amountIls: 200 },
};

export const PLAN_VOUCHER_BY_RANK: Record<CrewRankId, TierVoucherSpec> = {
  cadet: { pointsCost: 1500, amountIls: 200 },
  first_officer: { pointsCost: 2700, amountIls: 400 },
  captain: { pointsCost: 4200, amountIls: 650 },
  fleet_captain: { pointsCost: 5200, amountIls: 800 },
};

export interface CrewRankSpec {
  id: CrewRankId;
  minFlights24m: number;
  minSpendIls24m: number;
  multiplier: number;
  trackShortcut: 'five_pack' | 'ten_pack' | null;
  annualOffPeakUpgrades: number;
  earlyAccessHours: number;
}

export const CREW_RANKS: readonly CrewRankSpec[] = [
  {
    id: 'cadet',
    minFlights24m: 0,
    minSpendIls24m: 0,
    multiplier: 1.0,
    trackShortcut: null,
    annualOffPeakUpgrades: 0,
    earlyAccessHours: 0,
  },
  {
    id: 'first_officer',
    minFlights24m: 2,
    minSpendIls24m: 1500,
    multiplier: 1.25,
    trackShortcut: null,
    annualOffPeakUpgrades: 0,
    earlyAccessHours: 0,
  },
  {
    id: 'captain',
    minFlights24m: 4,
    minSpendIls24m: 3500,
    multiplier: 1.5,
    trackShortcut: 'five_pack',
    annualOffPeakUpgrades: 1,
    earlyAccessHours: 0,
  },
  {
    id: 'fleet_captain',
    minFlights24m: 7,
    minSpendIls24m: 6000,
    multiplier: 1.5,
    trackShortcut: 'ten_pack',
    annualOffPeakUpgrades: 2,
    earlyAccessHours: 48,
  },
] as const;

export type OffPeakUpgradeId = 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module';

export const EXTRA_JUMPSEAT_ADDON_ID = 'addon-extra-seat';
export const OFFPEAK_MODULE_ADDON_IDS = ['addon-cold-dark', 'addon-xwind-ifr'] as const;

export interface OffPeakUpgradeSpec {
  id: OffPeakUpgradeId;
  creditsCostIls: number;
  retailValueMinIls: number;
  retailValueMaxIls: number;
  offPeakOnly: boolean;
}

export const OFFPEAK_UPGRADES: readonly OffPeakUpgradeSpec[] = [
  {
    id: 'extra_jumpseat',
    creditsCostIls: 450,
    retailValueMinIls: 90,
    retailValueMaxIls: 90,
    offPeakOnly: false,
  },
  {
    id: 'offpeak_plus_30m',
    creditsCostIls: 900,
    retailValueMinIls: 200,
    retailValueMaxIls: 200,
    offPeakOnly: true,
  },
  {
    id: 'offpeak_module',
    creditsCostIls: 1100,
    retailValueMinIls: 200,
    retailValueMaxIls: 250,
    offPeakOnly: true,
  },
] as const;

interface UpgradeEligibilityInput {
  upgradeId: OffPeakUpgradeId;
  packageId: string;
  isOffPeak: boolean;
  selectedAddonIds?: readonly string[];
}

/**
 * Enforces Burn Path #3 upgrade binding so upgrades only discount a matching add-on or
 * off-peak 90m upgrade — preventing cash arbitrage against a bare base flight.
 */
export function isUpgradeEligibleForSelection(input: UpgradeEligibilityInput): boolean {
  const spec = OFFPEAK_UPGRADES.find((item) => item.id === input.upgradeId);
  if (!spec) return false;
  if (!isEligibleLoyaltyPackage(input.packageId)) return false;
  if (spec.offPeakOnly && !input.isOffPeak) return false;

  const addons = input.selectedAddonIds ?? [];
  if (input.upgradeId === 'extra_jumpseat') {
    return addons.includes(EXTRA_JUMPSEAT_ADDON_ID);
  }
  if (input.upgradeId === 'offpeak_plus_30m') {
    return input.packageId === 'pkg-ultimate-90';
  }
  if (input.upgradeId === 'offpeak_module') {
    return addons.some((id) => (OFFPEAK_MODULE_ADDON_IDS as readonly string[]).includes(id));
  }
  return false;
}

/**
 * Single-flight packages eligible for earning and redeeming Flight Credits.
 * Fail-closed allow-list: excludes `pkg-promo-45`, `pkg-corporate-crm`,
 * Flight Tracks, Gift Cards, and Vouchers (strict No Double Discounts).
 */
export const ELIGIBLE_LOYALTY_PACKAGE_IDS: ReadonlySet<string> = new Set([
  'pkg-discovery-30',
  'pkg-captain-60',
  'pkg-ultimate-90',
  'pkg-grand-120',
  'pkg-fear-of-flying-90',
  'pkg-pro-60',
  'pkg-pro-90',
  'pkg-assessment-prep-120',
]);

export function isEligibleLoyaltyPackage(packageId: string): boolean {
  return ELIGIBLE_LOYALTY_PACKAGE_IDS.has(packageId);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface CrewRankInput {
  qualifyingFlights24m: number;
  qualifyingSpendIls24m: number;
  hasFivePackTrack?: boolean;
  hasTenPackTrack?: boolean;
}

export function resolveCrewRank(input: CrewRankInput): CrewRankSpec {
  const flights = Number.isFinite(input.qualifyingFlights24m) ? Math.max(0, input.qualifyingFlights24m) : 0;
  const spend = Number.isFinite(input.qualifyingSpendIls24m) ? Math.max(0, input.qualifyingSpendIls24m) : 0;

  if (flights >= 7 || spend >= 6000 || Boolean(input.hasTenPackTrack)) {
    return CREW_RANKS[3];
  }
  if (flights >= 4 || spend >= 3500 || Boolean(input.hasFivePackTrack)) {
    return CREW_RANKS[2];
  }
  if (flights >= 2 || spend >= 1500) {
    return CREW_RANKS[1];
  }
  return CREW_RANKS[0];
}

/**
 * Resolves the points/spend-only Wix Loyalty Tier rank (excluding SimDream's flight-count
 * and 5/10-pack track shortcuts) so native Wix Loyalty Rewards V1 voucher conversions match
 * the tier Wix enforces server-side.
 */
export function resolveWixPointsTierRank(qualifyingPoints24m: number): CrewRankId {
  const pts = Number.isFinite(qualifyingPoints24m) ? Math.max(0, qualifyingPoints24m) : 0;
  if (pts >= CREW_RANKS[3].minSpendIls24m) return 'fleet_captain';
  if (pts >= CREW_RANKS[2].minSpendIls24m) return 'captain';
  if (pts >= CREW_RANKS[1].minSpendIls24m) return 'first_officer';
  return 'cadet';
}

/** Parses a Wix Loyalty Tier name (e.g. "First Officer", "Captain", "Fleet Captain") into a CrewRankId. */
export function parseWixTierRankName(tierName: string | undefined): CrewRankId | null {
  const normalized = tierName?.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!normalized) return null;
  if (normalized.includes('fleet captain')) return 'fleet_captain';
  if (normalized.includes('first officer')) return 'first_officer';
  if (normalized.includes('captain')) return 'captain';
  if (normalized.includes('cadet')) return 'cadet';
  return null;
}

export function isWithinCurrencyWindow(lastCompletedFlightAt: Date | null, now: Date): boolean {
  if (!lastCompletedFlightAt) return false;
  const lastMs = lastCompletedFlightAt.getTime();
  const nowMs = now.getTime();
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs)) return false;
  const elapsedMs = nowMs - lastMs;
  return elapsedMs >= 0 && elapsedMs <= CURRENCY_BONUS_DAYS * MS_PER_DAY;
}

interface FlightCreditsEarnInput {
  packageId: string;
  paidAmountIls: number;
  rankId: CrewRankId;
  withinCurrencyWindow: boolean;
  hasAnyDiscountApplied: boolean;
}

export function calculateFlightCreditsEarn(input: FlightCreditsEarnInput): number {
  if (input.hasAnyDiscountApplied) return 0;
  if (!isEligibleLoyaltyPackage(input.packageId)) return 0;
  const baseAmount = input.paidAmountIls;
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;

  const rank = CREW_RANKS.find((candidate) => candidate.id === input.rankId) ?? CREW_RANKS[0];
  const rawMultiplier = input.withinCurrencyWindow ? CURRENCY_BONUS_MULTIPLIER : rank.multiplier;
  const effectiveMultiplier = Math.min(CURRENCY_BONUS_MULTIPLIER, rawMultiplier);

  return Math.round(baseAmount * POINTS_PER_ILS_SPENT * effectiveMultiplier);
}

interface PlanOrderCreditsEarnInput {
  paidAmountIls: number;
  hasAnyDiscountApplied: boolean;
}

/**
 * Flight Track earn rule: full-price Flight Track / Pricing Plan orders earn
 * 1 Flight Point per ₪1 paid (flat 1.0×, never multiplied by 2×). Orders with any
 * discount, coupon, or voucher earn 0 points (strict No Double Discounts).
 */
export function calculatePlanOrderCreditsEarn(input: PlanOrderCreditsEarnInput): number {
  if (input.hasAnyDiscountApplied) return 0;
  if (!Number.isFinite(input.paidAmountIls) || input.paidAmountIls <= 0) return 0;
  return Math.round(input.paidAmountIls * POINTS_PER_ILS_SPENT);
}

export function pointsRequiredForDirectRedeemIls(discountIls: number): number {
  if (!Number.isFinite(discountIls) || discountIls <= 0) return 0;
  return Math.max(0, Math.round(discountIls) * DIRECT_REDEEM_POINTS_PER_ILS);
}

interface MaxRedeemableInput {
  subtotalIls: number;
  availableBalanceIls: number;
  isOffPeak: boolean;
  packageId: string;
  hasOtherOfferApplied: boolean;
}

export function calculateMaxRedeemableIls(input: MaxRedeemableInput): number {
  if (input.hasOtherOfferApplied) return 0;
  if (!isEligibleLoyaltyPackage(input.packageId)) return 0;
  if (!Number.isFinite(input.subtotalIls) || input.subtotalIls <= 0) return 0;
  if (!Number.isFinite(input.availableBalanceIls) || input.availableBalanceIls <= 0) return 0;

  const pointsCapIls = Math.floor(input.availableBalanceIls / DIRECT_REDEEM_POINTS_PER_ILS);
  const capPercent = input.isOffPeak ? REDEEM_CAP_OFFPEAK_PERCENT : REDEEM_CAP_PEAK_PERCENT;
  const orderCapIls = Math.floor((input.subtotalIls * capPercent) / 100);
  const maxWholeIls = Math.floor(Math.min(pointsCapIls, orderCapIls, REDEEM_MAX_SINGLE_FLIGHT_ILS));

  return maxWholeIls >= REDEEM_MIN_ILS ? maxWholeIls : 0;
}

/**
 * Off-peak Crew Club redemption window (50% order cap vs. 30% peak cap):
 * Sunday, Monday, or Tuesday departures between 10:00 and 17:59 Israel local time.
 */
export function isCrewClubOffPeakDeparture(flightDate: string, startTime: string): boolean {
  const cleanDate = flightDate.trim();
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime.trim());
  if (!isCalendarDate(cleanDate) || !timeMatch) return false;
  const hour = Number(timeMatch[1]);
  const dayOfWeek = weekdayOf(cleanDate); // 0 = Sun, 1 = Mon, 2 = Tue
  return dayOfWeek >= 0 && dayOfWeek <= 2 && hour >= 10 && hour < 18;
}
