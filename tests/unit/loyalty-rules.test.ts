import { describe, expect, it } from 'vitest';
import type { Language } from '@/lib/i18n/languages';
import {
  CREW_CLUB_COPY,
  CREW_CLUB_NAV_LABEL,
  CREW_CLUB_PROMO_COPY,
  CREW_RANKS,
  CURRENCY_BONUS_DAYS,
  CURRENCY_BONUS_MULTIPLIER,
  DIRECT_REDEEM_POINTS_PER_ILS,
  ELIGIBLE_LOYALTY_PACKAGE_IDS,
  ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK,
  ENGAGEMENT_SIGNUP_POINTS,
  ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
  EXTRA_JUMPSEAT_ADDON_ID,
  FLIGHT_VOUCHER_BY_RANK,
  FRIEND_GIFTCARD_COOLDOWN_DAYS,
  FRIEND_GIFTCARD_CONVERSION_ILS,
  FRIEND_GIFTCARD_CONVERSION_POINTS,
  OFFPEAK_MODULE_ADDON_IDS,
  OFFPEAK_UPGRADES,
  PLAN_VOUCHER_BY_RANK,
  PLAN_VOUCHER_CONVERSION_TIERS,
  PLAN_VOUCHER_MIN_ORDER_ILS,
  POINTS_PER_ILS_SPENT,
  PROMOCODE_CONVERSION_TIERS,
  PROMOCODE_MIN_ORDER_ILS,
  RANK_ROLLING_MONTHS,
  REDEEM_CAP_OFFPEAK_PERCENT,
  REDEEM_CAP_PEAK_PERCENT,
  REDEEM_MAX_PLAN_ILS,
  REDEEM_MAX_SINGLE_FLIGHT_ILS,
  REDEEM_MIN_ILS,
  REDEEM_MIN_POINTS,
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
  WINGMAN_SETTLEMENT_DELAY_HOURS,
  calculateFlightCreditsEarn,
  calculateMaxRedeemableIls,
  calculatePlanOrderCreditsEarn,
  getCrewClubCopy,
  getCrewClubNavLabel,
  getCrewClubPromoCopy,
  isUpgradeEligibleForSelection,
  isWithinCurrencyWindow,
  parseWixTierRankName,
  pointsRequiredForDirectRedeemIls,
  resolveCrewRank,
  resolveWixPointsTierRank,
} from '@/lib/loyalty';
import {
  DASHBOARD_VOUCHERS_COPY,
  getDashboardVouchersCopy,
  type DashboardVouchersCopy,
} from '@/lib/loyalty/dashboard-vouchers-copy';
import {
  POINTS_GUIDE_COPY,
  getPointsGuideCopy,
  type PointsGuideCopy,
} from '@/lib/loyalty/points-guide-copy';

const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW_SCRIPT = /[\u0590-\u05FF]/;
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;
const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/;
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;

const FORBIDDEN_CLAIMS = [
  /\bstripe\b/i,
  /\barcade\b/i,
  /\bamusement ride\b/i,
  /\bplastic toy\b/i,
  /\btherapy\b/i,
  /\bcontrol[- ]loading\b/i,
  /\bsigned (?:flight )?certificate\b/i,
  /\bofficial logbook stamp\b/i,
  /\bdriver['’]s seat\b/i,
  /מושב הנהג/,
  /טיפול/,
  /חותמת לוגבוק/,
  /علاج/,
  /مقعد السائق/,
];

function collectStrings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((child, idx) => collectStrings(child, `${path}[${idx}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => collectStrings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

describe('SimDream Crew Club — authoritative constants', () => {
  it('matches all owner-approved values from LOYALTY_PROGRAM_SPEC.md', () => {
    expect(POINTS_PER_ILS_SPENT).toBe(1);
    expect(DIRECT_REDEEM_POINTS_PER_ILS).toBe(10);
    expect(CURRENCY_BONUS_DAYS).toBe(90);
    expect(CURRENCY_BONUS_MULTIPLIER).toBe(2);
    expect(RANK_ROLLING_MONTHS).toBe(24);
    expect(REDEEM_MIN_ILS).toBe(25);
    expect(REDEEM_MIN_POINTS).toBe(250);
    expect(REDEEM_CAP_PEAK_PERCENT).toBe(30);
    expect(REDEEM_CAP_OFFPEAK_PERCENT).toBe(50);
    expect(REDEEM_MAX_SINGLE_FLIGHT_ILS).toBe(300);
    expect(REDEEM_MAX_PLAN_ILS).toBe(800);
    expect(PROMOCODE_CONVERSION_TIERS).toEqual([50, 100, 150, 200]);
    expect(PROMOCODE_MIN_ORDER_ILS).toBe(450);
    expect(PLAN_VOUCHER_CONVERSION_TIERS).toEqual([200, 400, 650, 800]);
    expect(PLAN_VOUCHER_MIN_ORDER_ILS).toBe(2500);
    expect(FRIEND_GIFTCARD_CONVERSION_ILS).toBe(200);
    expect(FRIEND_GIFTCARD_CONVERSION_POINTS).toBe(2200);
    expect(FRIEND_GIFTCARD_COOLDOWN_DAYS).toBe(30);
    expect(ENGAGEMENT_SIGNUP_POINTS).toBe(50);
    expect(ENGAGEMENT_SOCIAL_FOLLOW_POINTS).toBe(50);
    expect(ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK).toEqual({
      cadet: 150,
      first_officer: 250,
      captain: 400,
      fleet_captain: 600,
    });
    expect(FLIGHT_VOUCHER_BY_RANK).toEqual({
      cadet: { pointsCost: 600, amountIls: 50 },
      first_officer: { pointsCost: 1000, amountIls: 100 },
      captain: { pointsCost: 1400, amountIls: 150 },
      fleet_captain: { pointsCost: 1800, amountIls: 200 },
    });
    expect(PLAN_VOUCHER_BY_RANK).toEqual({
      cadet: { pointsCost: 1500, amountIls: 200 },
      first_officer: { pointsCost: 2700, amountIls: 400 },
      captain: { pointsCost: 4200, amountIls: 650 },
      fleet_captain: { pointsCost: 5200, amountIls: 800 },
    });
    expect(WINGMAN_FRIEND_PROMO_ILS).toBe(50);
    expect(WINGMAN_REFERRER_GIFTCARD_ILS).toBe(100);
    expect(WINGMAN_REFERRAL_MIN_DURATION_MINUTES).toBe(60);
    expect(WINGMAN_SETTLEMENT_DELAY_HOURS).toBe(24);
    expect(WINGMAN_ANNUAL_CAP).toBe(10);
    expect(WELCOME_JUMPSEAT_MIN_ORDER_ILS).toBe(690);
  });

  it('defines the 4 Crew Ranks and 3 Off-Peak Upgrades accurately', () => {
    expect(CREW_RANKS.map((r) => [r.id, r.multiplier])).toEqual([
      ['cadet', 1.0],
      ['first_officer', 1.25],
      ['captain', 1.5],
      ['fleet_captain', 1.5],
    ]);
    expect(OFFPEAK_UPGRADES).toEqual([
      { id: 'extra_jumpseat', creditsCostIls: 450, retailValueMinIls: 90, retailValueMaxIls: 90, offPeakOnly: false },
      { id: 'offpeak_plus_30m', creditsCostIls: 900, retailValueMinIls: 160, retailValueMaxIls: 160, offPeakOnly: true },
      { id: 'offpeak_module', creditsCostIls: 1100, retailValueMinIls: 200, retailValueMaxIls: 250, offPeakOnly: true },
    ]);
    expect(EXTRA_JUMPSEAT_ADDON_ID).toBe('addon-extra-seat');
    expect(OFFPEAK_MODULE_ADDON_IDS).toEqual(['addon-cold-dark', 'addon-xwind-ifr']);
  });
});

describe('isUpgradeEligibleForSelection', () => {
  it('requires addon-extra-seat for extra_jumpseat and allows it on both peak and off-peak eligible packages', () => {
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: 'pkg-captain-60',
        isOffPeak: true,
      })
    ).toBe(false);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: 'pkg-captain-60',
        isOffPeak: true,
        selectedAddonIds: ['addon-cold-dark'],
      })
    ).toBe(false);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: 'pkg-captain-60',
        isOffPeak: false,
        selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID],
      })
    ).toBe(true);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: 'pkg-ultimate-90',
        isOffPeak: true,
        selectedAddonIds: ['addon-cold-dark', EXTRA_JUMPSEAT_ADDON_ID],
      })
    ).toBe(true);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: 'pkg-promo-45',
        isOffPeak: true,
        selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID],
      })
    ).toBe(false);
  });

  it('requires addon-cold-dark or addon-xwind-ifr AND off-peak timing for offpeak_module', () => {
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: 'pkg-captain-60',
        isOffPeak: true,
      })
    ).toBe(false);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: 'pkg-captain-60',
        isOffPeak: true,
        selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID],
      })
    ).toBe(false);
    for (const moduleAddon of OFFPEAK_MODULE_ADDON_IDS) {
      expect(
        isUpgradeEligibleForSelection({
          upgradeId: 'offpeak_module',
          packageId: 'pkg-captain-60',
          isOffPeak: true,
          selectedAddonIds: [moduleAddon],
        })
      ).toBe(true);
      expect(
        isUpgradeEligibleForSelection({
          upgradeId: 'offpeak_module',
          packageId: 'pkg-captain-60',
          isOffPeak: false,
          selectedAddonIds: [moduleAddon],
        })
      ).toBe(false);
    }
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: 'pkg-promo-45',
        isOffPeak: true,
        selectedAddonIds: ['addon-cold-dark'],
      })
    ).toBe(false);
  });

  it('allows offpeak_plus_30m exclusively on pkg-ultimate-90 during off-peak departures', () => {
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_plus_30m',
        packageId: 'pkg-ultimate-90',
        isOffPeak: true,
      })
    ).toBe(true);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_plus_30m',
        packageId: 'pkg-ultimate-90',
        isOffPeak: false,
      })
    ).toBe(false);
    for (const otherPkg of ['pkg-discovery-30', 'pkg-captain-60', 'pkg-grand-120', 'pkg-promo-45']) {
      expect(
        isUpgradeEligibleForSelection({
          upgradeId: 'offpeak_plus_30m',
          packageId: otherPkg,
          isOffPeak: true,
        })
      ).toBe(false);
    }
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'unknown_upgrade' as never,
        packageId: 'pkg-ultimate-90',
        isOffPeak: true,
      })
    ).toBe(false);
  });
});

describe('resolveCrewRank', () => {
  it('assigns Cadet for 0–1 flights and low spend', () => {
    expect(resolveCrewRank({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0 }).id).toBe('cadet');
    expect(resolveCrewRank({ qualifyingFlights24m: 1, qualifyingSpendIls24m: 1499 }).id).toBe('cadet');
  });

  it('promotes to First Officer at 2 flights OR ₪1,500', () => {
    expect(resolveCrewRank({ qualifyingFlights24m: 2, qualifyingSpendIls24m: 900 }).id).toBe('first_officer');
    expect(resolveCrewRank({ qualifyingFlights24m: 1, qualifyingSpendIls24m: 1500 }).id).toBe('first_officer');
  });

  it('promotes to Captain at 4 flights, ₪3,500, OR any 5-pack track', () => {
    expect(resolveCrewRank({ qualifyingFlights24m: 4, qualifyingSpendIls24m: 1800 }).id).toBe('captain');
    expect(resolveCrewRank({ qualifyingFlights24m: 2, qualifyingSpendIls24m: 3500 }).id).toBe('captain');
    expect(resolveCrewRank({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: true }).id).toBe('captain');
  });

  it('promotes to Fleet Captain at 7 flights, ₪6,000, OR any 10-pack track', () => {
    expect(resolveCrewRank({ qualifyingFlights24m: 7, qualifyingSpendIls24m: 3150 }).id).toBe('fleet_captain');
    expect(resolveCrewRank({ qualifyingFlights24m: 3, qualifyingSpendIls24m: 6000 }).id).toBe('fleet_captain');
    expect(resolveCrewRank({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasTenPackTrack: true }).id).toBe('fleet_captain');
    expect(resolveCrewRank({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: true, hasTenPackTrack: true }).id).toBe('fleet_captain');
  });

  it('sanitizes negative or non-finite inputs safely to Cadet', () => {
    expect(resolveCrewRank({ qualifyingFlights24m: -5, qualifyingSpendIls24m: Number.NaN }).id).toBe('cadet');
  });

  it('resolves Wix points-only tier rank and parses Wix tier names accurately', () => {
    expect(resolveWixPointsTierRank(0)).toBe('cadet');
    expect(resolveWixPointsTierRank(1499)).toBe('cadet');
    expect(resolveWixPointsTierRank(1500)).toBe('first_officer');
    expect(resolveWixPointsTierRank(2750)).toBe('first_officer'); // 5-pack spend is First Officer in Wix points tiers
    expect(resolveWixPointsTierRank(3500)).toBe('captain');
    expect(resolveWixPointsTierRank(5999)).toBe('captain');
    expect(resolveWixPointsTierRank(6000)).toBe('fleet_captain');
    expect(resolveWixPointsTierRank(-100)).toBe('cadet');
    expect(resolveWixPointsTierRank(Number.NaN)).toBe('cadet');

    expect(parseWixTierRankName('Cadet')).toBe('cadet');
    expect(parseWixTierRankName('First Officer')).toBe('first_officer');
    expect(parseWixTierRankName('first_officer')).toBe('first_officer');
    expect(parseWixTierRankName('Captain')).toBe('captain');
    expect(parseWixTierRankName('Fleet Captain')).toBe('fleet_captain');
    expect(parseWixTierRankName('fleet-captain')).toBe('fleet_captain');
    expect(parseWixTierRankName('')).toBeNull();
    expect(parseWixTierRankName('Unknown Tier')).toBeNull();
  });
});

describe('isWithinCurrencyWindow', () => {
  const base = new Date('2026-06-01T12:00:00Z');
  const dayMs = 24 * 60 * 60 * 1000;

  it('returns true for elapsed time strictly <= 90 days', () => {
    expect(isWithinCurrencyWindow(base, base)).toBe(true);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 45 * dayMs))).toBe(true);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 90 * dayMs))).toBe(true);
  });

  it('returns false past 90 days, for null, invalid dates, or future timestamps', () => {
    expect(isWithinCurrencyWindow(null, base)).toBe(false);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 90 * dayMs + 1))).toBe(false);
    expect(isWithinCurrencyWindow(new Date(base.getTime() + 1000), base)).toBe(false);
    expect(isWithinCurrencyWindow(new Date('invalid'), base)).toBe(false);
  });
});

describe('calculateFlightCreditsEarn', () => {
  it('earns 1 Flight Point per ₪1 paid at Cadet 1× across all 8 eligible packages', () => {
    const cases: Array<[string, number]> = [
      ['pkg-discovery-30', 450],
      ['pkg-captain-60', 690],
      ['pkg-ultimate-90', 850],
      ['pkg-grand-120', 1200],
      ['pkg-fear-of-flying-90', 850],
      ['pkg-pro-60', 850],
      ['pkg-pro-90', 1100],
      ['pkg-assessment-prep-120', 1350],
    ];
    expect(cases.map(([id]) => id).sort()).toEqual([...ELIGIBLE_LOYALTY_PACKAGE_IDS].sort());

    for (const [packageId, paidAmountIls] of cases) {
      expect(
        calculateFlightCreditsEarn({
          packageId,
          paidAmountIls,
          rankId: 'cadet',
          withinCurrencyWindow: false,
          hasAnyDiscountApplied: false,
        })
      ).toBe(paidAmountIls);
    }
  });

  it('applies rank multipliers (1.25× / 1.5×) outside the 90-day window', () => {
    expect(
      calculateFlightCreditsEarn({
        packageId: 'pkg-captain-60',
        paidAmountIls: 690,
        rankId: 'first_officer',
        withinCurrencyWindow: false,
        hasAnyDiscountApplied: false,
      })
    ).toBe(863);
    expect(
      calculateFlightCreditsEarn({
        packageId: 'pkg-captain-60',
        paidAmountIls: 690,
        rankId: 'captain',
        withinCurrencyWindow: false,
        hasAnyDiscountApplied: false,
      })
    ).toBe(1035);
    expect(
      calculateFlightCreditsEarn({
        packageId: 'pkg-grand-120',
        paidAmountIls: 1200,
        rankId: 'fleet_captain',
        withinCurrencyWindow: false,
        hasAnyDiscountApplied: false,
      })
    ).toBe(1800);
  });

  it('enforces the 90-day 2× currency ceiling and NEVER stacks to 3×', () => {
    for (const rankId of ['cadet', 'first_officer', 'captain', 'fleet_captain'] as const) {
      expect(
        calculateFlightCreditsEarn({
          packageId: 'pkg-captain-60',
          paidAmountIls: 690,
          rankId,
          withinCurrencyWindow: true,
          hasAnyDiscountApplied: false,
        })
      ).toBe(1380);
      expect(
        calculateFlightCreditsEarn({
          packageId: 'pkg-ultimate-90',
          paidAmountIls: 850,
          rankId,
          withinCurrencyWindow: true,
          hasAnyDiscountApplied: false,
        })
      ).toBe(1700);
    }
  });

  it('returns 0 for discounted orders, pkg-promo-45, corporate, tracks, and gift cards', () => {
    expect(
      calculateFlightCreditsEarn({
        packageId: 'pkg-captain-60',
        paidAmountIls: 690,
        rankId: 'fleet_captain',
        withinCurrencyWindow: true,
        hasAnyDiscountApplied: true,
      })
    ).toBe(0);

    for (const ineligibleId of [
      'pkg-promo-45',
      'pkg-corporate-crm',
      'flight-foundations-5x60',
      'pro-interview-3x90',
      'gift-card-100',
      'voucher-690',
      '',
    ]) {
      expect(
        calculateFlightCreditsEarn({
          packageId: ineligibleId,
          paidAmountIls: 690,
          rankId: 'captain',
          withinCurrencyWindow: true,
          hasAnyDiscountApplied: false,
        })
      ).toBe(0);
    }
  });
});

describe('calculateMaxRedeemableIls', () => {
  it('caps at 30% peak and 50% off-peak of the order subtotal at 10 pts = ₪1 without Zeno paradox', () => {
    // ₪690 peak 30% = ₪207; a pilot with 1,200 pts (₪120) can spend all ₪120
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 1200,
        isOffPeak: false,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(120);
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 5000,
        isOffPeak: false,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(207);
    // ₪450 off-peak 50% = ₪225 (below ₪300 single-flight hard cap)
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 450,
        availableBalanceIls: 5000,
        isOffPeak: true,
        packageId: 'pkg-discovery-30',
        hasOtherOfferApplied: false,
      })
    ).toBe(225);
    // ₪690 off-peak 50% = ₪345 -> clamped to REDEEM_MAX_SINGLE_FLIGHT_ILS (₪300)
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 5000,
        isOffPeak: true,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(300);
    // pkg-grand-120 ₪1,200 off-peak (50% = ₪600) with 27,500 pts balance -> hard-capped at ₪300, not ₪600
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 1200,
        availableBalanceIls: 27500,
        isOffPeak: true,
        packageId: 'pkg-grand-120',
        hasOtherOfferApplied: false,
      })
    ).toBe(300);
    // pkg-grand-120 ₪1,200 peak (30% = ₪360) with 27,500 pts balance -> hard-capped at ₪300, not ₪360
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 1200,
        availableBalanceIls: 27500,
        isOffPeak: false,
        packageId: 'pkg-grand-120',
        hasOtherOfferApplied: false,
      })
    ).toBe(300);
    // Balance below both percentage cap and ₪300 cap stays uncapped at whole-shekel points value
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 1200,
        availableBalanceIls: 2500,
        isOffPeak: true,
        packageId: 'pkg-grand-120',
        hasOtherOfferApplied: false,
      })
    ).toBe(250);
    expect(pointsRequiredForDirectRedeemIls(25)).toBe(250);
    expect(pointsRequiredForDirectRedeemIls(200)).toBe(2000);
    expect(pointsRequiredForDirectRedeemIls(0)).toBe(0);
    expect(pointsRequiredForDirectRedeemIls(-50)).toBe(0);
  });

  it('enforces the 250 pts (₪25) minimum whole-shekel floor', () => {
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 249,
        isOffPeak: false,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(0);
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 250,
        isOffPeak: false,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(25);
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 690,
        availableBalanceIls: 259,
        isOffPeak: false,
        packageId: 'pkg-captain-60',
        hasOtherOfferApplied: false,
      })
    ).toBe(25);
  });

  it('enforces No Double Discounts and excludes ineligible products', () => {
    expect(
      calculateMaxRedeemableIls({
        subtotalIls: 850,
        availableBalanceIls: 3000,
        isOffPeak: true,
        packageId: 'pkg-ultimate-90',
        hasOtherOfferApplied: true,
      })
    ).toBe(0);

    for (const ineligibleId of ['pkg-promo-45', 'pkg-corporate-crm', 'flight-foundations-5x60', 'gift-card-500']) {
      expect(
        calculateMaxRedeemableIls({
          subtotalIls: 690,
          availableBalanceIls: 2000,
          isOffPeak: true,
          packageId: ineligibleId,
          hasOtherOfferApplied: false,
        })
      ).toBe(0);
    }
  });
});

describe('calculatePlanOrderCreditsEarn', () => {
  it('earns flat 1× Flight Credits per ₪1 paid on full-price Flight Track plans', () => {
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 2750, hasAnyDiscountApplied: false })).toBe(2750);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 5950, hasAnyDiscountApplied: false })).toBe(5950);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 2565, hasAnyDiscountApplied: false })).toBe(2565);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 2750.4, hasAnyDiscountApplied: false })).toBe(2750);
  });

  it('returns 0 for discounted plans or non-positive/non-finite amounts', () => {
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 2750, hasAnyDiscountApplied: true })).toBe(0);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 5950, hasAnyDiscountApplied: true })).toBe(0);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: 0, hasAnyDiscountApplied: false })).toBe(0);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: -2750, hasAnyDiscountApplied: false })).toBe(0);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: Number.NaN, hasAnyDiscountApplied: false })).toBe(0);
    expect(calculatePlanOrderCreditsEarn({ paidAmountIls: Number.POSITIVE_INFINITY, hasAnyDiscountApplied: false })).toBe(0);
  });
});

describe('Crew Club 7-locale copy parity, RTL hygiene & fact-lock', () => {
  it('ships complete, non-empty copy across all 7 locales with exact structural parity', () => {
    expect(Object.keys(CREW_CLUB_COPY).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(CREW_CLUB_PROMO_COPY).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(CREW_CLUB_NAV_LABEL).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(DASHBOARD_VOUCHERS_COPY).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(POINTS_GUIDE_COPY).sort()).toEqual([...LOCALES].sort());

    const enVouchers = DASHBOARD_VOUCHERS_COPY.en;
    const enVoucherKeys = Object.keys(enVouchers).sort() as Array<keyof DashboardVouchersCopy>;
    const sharedAcrossLocales = new Set<keyof DashboardVouchersCopy>([
      'shareWhatsappCta',
      'shareEmailCta',
      'whatsappPlaceholder',
      'friendEmailPlaceholder',
      'emailPlaceholder',
    ]);
    const enPointsGuide = POINTS_GUIDE_COPY.en;
    const enPointsGuideKeys = Object.keys(enPointsGuide).sort() as Array<keyof PointsGuideCopy>;
    const expectedTriggerIds = enPointsGuide.triggers.map((t) => t.id);
    const expectedHighlightIds = enPointsGuide.highlights.map((h) => h.id);

    for (const lang of LOCALES) {
      const pageCopy = getCrewClubCopy(lang);
      const promoCopy = getCrewClubPromoCopy(lang);
      const vouchersCopy = getDashboardVouchersCopy(lang);
      const guideCopy = getPointsGuideCopy(lang);
      expect(getCrewClubNavLabel(lang).trim().length).toBeGreaterThan(0);

      expect(pageCopy.earnExamples).toHaveLength(4);
      expect(pageCopy.ranks.map((r) => r.id)).toEqual(CREW_RANKS.map((r) => r.id));
      expect(pageCopy.redeemPaths).toHaveLength(3);
      expect(pageCopy.upgrades.map((u) => u.id)).toEqual(OFFPEAK_UPGRADES.map((u) => u.id));
      expect(pageCopy.finePrintItems).toHaveLength(5);
      expect(pageCopy.faqs).toHaveLength(5);

      expect(Object.keys(vouchersCopy).sort()).toEqual(enVoucherKeys);
      if (lang !== 'en') {
        for (const key of enVoucherKeys) {
          if (sharedAcrossLocales.has(key)) continue;
          expect(
            vouchersCopy[key],
            `${lang}.vouchers.${key} leaked untranslated English copy`
          ).not.toBe(enVouchers[key]);
        }
      }

      expect(Object.keys(guideCopy).sort()).toEqual(enPointsGuideKeys);
      expect(guideCopy.triggers.map((t) => t.id)).toEqual(expectedTriggerIds);
      expect(guideCopy.highlights.map((h) => h.id)).toEqual(expectedHighlightIds);
      expect(Object.keys(guideCopy.rankNames).sort()).toEqual(CREW_RANKS.map((r) => r.id).sort());
      expect(guideCopy.checkoutValueHint, `${lang}.pointsGuide.checkoutValueHint`).toContain('{ils}');
      expect(guideCopy.flightVoucherCta, `${lang}.pointsGuide.flightVoucherCta`).toContain('{pts}');
      expect(guideCopy.flightVoucherCta, `${lang}.pointsGuide.flightVoucherCta`).toContain('{ils}');
      expect(guideCopy.planVoucherCta, `${lang}.pointsGuide.planVoucherCta`).toContain('{pts}');
      expect(guideCopy.planVoucherCta, `${lang}.pointsGuide.planVoucherCta`).toContain('{ils}');
      expect(guideCopy.friendGiftCardCta, `${lang}.pointsGuide.friendGiftCardCta`).toContain('{pts}');

      const allLeaves = [
        ...collectStrings(pageCopy, `${lang}.page`),
        ...collectStrings(promoCopy, `${lang}.promo`),
        ...collectStrings(vouchersCopy, `${lang}.vouchers`),
        ...collectStrings(guideCopy, `${lang}.pointsGuide`),
      ];
      expect(allLeaves.filter(([, text]) => text.trim() === '')).toEqual([]);
    }
    expect(getPointsGuideCopy('xx' as Language)).toBe(POINTS_GUIDE_COPY.en);
  });

  it.each(LOCALES)('keeps %s copy free of foreign scripts, forbidden claims, and anti-slop errors', (lang) => {
    const leaves = [
      ...collectStrings(CREW_CLUB_COPY[lang], `${lang}.page`),
      ...collectStrings(CREW_CLUB_PROMO_COPY[lang], `${lang}.promo`),
      ...collectStrings(DASHBOARD_VOUCHERS_COPY[lang], `${lang}.vouchers`),
      ...collectStrings(POINTS_GUIDE_COPY[lang], `${lang}.pointsGuide`),
      [`${lang}.nav`, CREW_CLUB_NAV_LABEL[lang]],
    ];

    for (const [keyPath, text] of leaves) {
      if (lang !== 'he') expect(HEBREW_SCRIPT.test(text), `${keyPath} leaked Hebrew`).toBe(false);
      if (lang !== 'ar') expect(ARABIC_SCRIPT.test(text), `${keyPath} leaked Arabic`).toBe(false);
      if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${keyPath} used Eastern Arabic digits`).toBe(false);
      if (lang === 'he') {
        const unhyphenated = [...text.matchAll(UNHYPHENATED_HEBREW_PREFIX)].map((m) => m[0].trim());
        expect(unhyphenated, `${keyPath} unhyphenated Hebrew prefix in ${JSON.stringify(text)}`).toEqual([]);
      }
      for (const pattern of FORBIDDEN_CLAIMS) {
        expect(pattern.test(text), `${keyPath} matched forbidden pattern ${pattern}`).toBe(false);
      }
    }
  });
});
