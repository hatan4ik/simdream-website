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
import { DASHBOARD_VOUCHERS_COPY, getDashboardVouchersCopy, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import { POINTS_GUIDE_COPY, getPointsGuideCopy, type PointsGuideCopy } from '@/lib/loyalty/points-guide-copy';

const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW_SCRIPT = /[\u0590-\u05FF]/;
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;
const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/;
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;
const FORBIDDEN_CLAIMS = [
  /\bstripe\b/i, /\barcade\b/i, /\bamusement ride\b/i, /\bplastic toy\b/i, /\btherapy\b/i,
  /\bcontrol[- ]loading\b/i, /\bsigned (?:flight )?certificate\b/i, /\bofficial logbook stamp\b/i,
  /\bdriver['’]s seat\b/i, /מושב הנהג/, /טיפול/, /חותמת לוגבוק/, /علاج/, /مقعد السائق/,
];

function collectStrings(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[prefix, value]];
  if (Array.isArray(value)) return value.flatMap((c, i) => collectStrings(c, `${prefix}[${i}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => collectStrings(v, prefix ? `${prefix}.${k}` : k));
  }
  return [];
}

const earn = (overrides: Partial<Parameters<typeof calculateFlightCreditsEarn>[0]> = {}) =>
  calculateFlightCreditsEarn({
    packageId: 'pkg-captain-60', paidAmountIls: 690, rankId: 'cadet',
    withinCurrencyWindow: false, hasAnyDiscountApplied: false, ...overrides,
  });

const maxRedeem = (overrides: Partial<Parameters<typeof calculateMaxRedeemableIls>[0]> = {}) =>
  calculateMaxRedeemableIls({
    subtotalIls: 690, availableBalanceIls: 5000, isOffPeak: false,
    packageId: 'pkg-captain-60', hasOtherOfferApplied: false, ...overrides,
  });

describe('SimDream Crew Club — authoritative constants', () => {
  it('matches all owner-approved values, ranks, and off-peak upgrades', () => {
    expect({
      POINTS_PER_ILS_SPENT, DIRECT_REDEEM_POINTS_PER_ILS, CURRENCY_BONUS_DAYS, CURRENCY_BONUS_MULTIPLIER,
      RANK_ROLLING_MONTHS, REDEEM_MIN_ILS, REDEEM_MIN_POINTS, REDEEM_CAP_PEAK_PERCENT,
      REDEEM_CAP_OFFPEAK_PERCENT, REDEEM_MAX_SINGLE_FLIGHT_ILS, REDEEM_MAX_PLAN_ILS,
      PROMOCODE_CONVERSION_TIERS, PROMOCODE_MIN_ORDER_ILS, PLAN_VOUCHER_CONVERSION_TIERS,
      PLAN_VOUCHER_MIN_ORDER_ILS, FRIEND_GIFTCARD_CONVERSION_ILS, FRIEND_GIFTCARD_CONVERSION_POINTS,
      FRIEND_GIFTCARD_COOLDOWN_DAYS, ENGAGEMENT_SIGNUP_POINTS, ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
      ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK, FLIGHT_VOUCHER_BY_RANK, PLAN_VOUCHER_BY_RANK,
      WINGMAN_FRIEND_PROMO_ILS, WINGMAN_REFERRER_GIFTCARD_ILS, WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
      WINGMAN_SETTLEMENT_DELAY_HOURS, WINGMAN_ANNUAL_CAP, WELCOME_JUMPSEAT_MIN_ORDER_ILS,
      EXTRA_JUMPSEAT_ADDON_ID, OFFPEAK_MODULE_ADDON_IDS,
    }).toEqual({
      POINTS_PER_ILS_SPENT: 1, DIRECT_REDEEM_POINTS_PER_ILS: 10, CURRENCY_BONUS_DAYS: 90, CURRENCY_BONUS_MULTIPLIER: 2,
      RANK_ROLLING_MONTHS: 24, REDEEM_MIN_ILS: 25, REDEEM_MIN_POINTS: 250, REDEEM_CAP_PEAK_PERCENT: 30,
      REDEEM_CAP_OFFPEAK_PERCENT: 50, REDEEM_MAX_SINGLE_FLIGHT_ILS: 300, REDEEM_MAX_PLAN_ILS: 800,
      PROMOCODE_CONVERSION_TIERS: [50, 100, 150, 200], PROMOCODE_MIN_ORDER_ILS: 450,
      PLAN_VOUCHER_CONVERSION_TIERS: [200, 400, 650, 800], PLAN_VOUCHER_MIN_ORDER_ILS: 2500,
      FRIEND_GIFTCARD_CONVERSION_ILS: 200, FRIEND_GIFTCARD_CONVERSION_POINTS: 2200, FRIEND_GIFTCARD_COOLDOWN_DAYS: 0,
      ENGAGEMENT_SIGNUP_POINTS: 50, ENGAGEMENT_SOCIAL_FOLLOW_POINTS: 50,
      ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK: { cadet: 150, first_officer: 250, captain: 400, fleet_captain: 600 },
      FLIGHT_VOUCHER_BY_RANK: {
        cadet: { pointsCost: 600, amountIls: 50 }, first_officer: { pointsCost: 1000, amountIls: 100 },
        captain: { pointsCost: 1400, amountIls: 150 }, fleet_captain: { pointsCost: 1800, amountIls: 200 },
      },
      PLAN_VOUCHER_BY_RANK: {
        cadet: { pointsCost: 1500, amountIls: 200 }, first_officer: { pointsCost: 2700, amountIls: 400 },
        captain: { pointsCost: 4200, amountIls: 650 }, fleet_captain: { pointsCost: 5200, amountIls: 800 },
      },
      WINGMAN_FRIEND_PROMO_ILS: 50, WINGMAN_REFERRER_GIFTCARD_ILS: 100, WINGMAN_REFERRAL_MIN_DURATION_MINUTES: 60,
      WINGMAN_SETTLEMENT_DELAY_HOURS: 24, WINGMAN_ANNUAL_CAP: 10, WELCOME_JUMPSEAT_MIN_ORDER_ILS: 690,
      EXTRA_JUMPSEAT_ADDON_ID: 'addon-extra-seat', OFFPEAK_MODULE_ADDON_IDS: ['addon-cold-dark', 'addon-xwind-ifr'],
    });
    expect(CREW_RANKS.map((r) => [r.id, r.multiplier])).toEqual([
      ['cadet', 1.0], ['first_officer', 1.25], ['captain', 1.5], ['fleet_captain', 1.5],
    ]);
    expect(OFFPEAK_UPGRADES).toEqual([
      { id: 'extra_jumpseat', creditsCostIls: 450, retailValueMinIls: 90, retailValueMaxIls: 90, offPeakOnly: false },
      { id: 'offpeak_plus_30m', creditsCostIls: 900, retailValueMinIls: 160, retailValueMaxIls: 160, offPeakOnly: true },
      { id: 'offpeak_module', creditsCostIls: 1100, retailValueMinIls: 200, retailValueMaxIls: 250, offPeakOnly: true },
    ]);
  });
});

describe('isUpgradeEligibleForSelection', () => {
  it.each<[string, Parameters<typeof isUpgradeEligibleForSelection>[0], boolean]>([
    ['jumpseat without addons', { upgradeId: 'extra_jumpseat', packageId: 'pkg-captain-60', isOffPeak: true }, false],
    ['jumpseat with wrong addon', { upgradeId: 'extra_jumpseat', packageId: 'pkg-captain-60', isOffPeak: true, selectedAddonIds: ['addon-cold-dark'] }, false],
    ['jumpseat peak eligible', { upgradeId: 'extra_jumpseat', packageId: 'pkg-captain-60', isOffPeak: false, selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID] }, true],
    ['jumpseat offpeak with extra addon', { upgradeId: 'extra_jumpseat', packageId: 'pkg-ultimate-90', isOffPeak: true, selectedAddonIds: ['addon-cold-dark', EXTRA_JUMPSEAT_ADDON_ID] }, true],
    ['jumpseat ineligible pkg-promo-45', { upgradeId: 'extra_jumpseat', packageId: 'pkg-promo-45', isOffPeak: true, selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID] }, false],
    ['module without addons', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: true }, false],
    ['module with only jumpseat', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: true, selectedAddonIds: [EXTRA_JUMPSEAT_ADDON_ID] }, false],
    ['module cold-dark offpeak', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: true, selectedAddonIds: ['addon-cold-dark'] }, true],
    ['module cold-dark peak', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: false, selectedAddonIds: ['addon-cold-dark'] }, false],
    ['module xwind offpeak', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: true, selectedAddonIds: ['addon-xwind-ifr'] }, true],
    ['module xwind peak', { upgradeId: 'offpeak_module', packageId: 'pkg-captain-60', isOffPeak: false, selectedAddonIds: ['addon-xwind-ifr'] }, false],
    ['module ineligible pkg-promo-45', { upgradeId: 'offpeak_module', packageId: 'pkg-promo-45', isOffPeak: true, selectedAddonIds: ['addon-cold-dark'] }, false],
    ['plus30m 90m offpeak', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-ultimate-90', isOffPeak: true }, true],
    ['plus30m 90m peak', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-ultimate-90', isOffPeak: false }, false],
    ['plus30m 30m', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-discovery-30', isOffPeak: true }, false],
    ['plus30m 60m', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-captain-60', isOffPeak: true }, false],
    ['plus30m 120m', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-grand-120', isOffPeak: true }, false],
    ['plus30m promo45', { upgradeId: 'offpeak_plus_30m', packageId: 'pkg-promo-45', isOffPeak: true }, false],
    ['unknown upgrade id', { upgradeId: 'unknown_upgrade' as never, packageId: 'pkg-ultimate-90', isOffPeak: true }, false],
  ])('%s -> %s', (_label, input, expected) => {
    expect(isUpgradeEligibleForSelection(input)).toBe(expected);
  });
});

describe('rank resolution & currency window', () => {
  it.each<[Parameters<typeof resolveCrewRank>[0], string]>([
    [{ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0 }, 'cadet'],
    [{ qualifyingFlights24m: 1, qualifyingSpendIls24m: 1499 }, 'cadet'],
    [{ qualifyingFlights24m: -5, qualifyingSpendIls24m: Number.NaN }, 'cadet'],
    [{ qualifyingFlights24m: 2, qualifyingSpendIls24m: 900 }, 'first_officer'],
    [{ qualifyingFlights24m: 1, qualifyingSpendIls24m: 1500 }, 'first_officer'],
    [{ qualifyingFlights24m: 4, qualifyingSpendIls24m: 1800 }, 'captain'],
    [{ qualifyingFlights24m: 2, qualifyingSpendIls24m: 3500 }, 'captain'],
    [{ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: true }, 'captain'],
    [{ qualifyingFlights24m: 7, qualifyingSpendIls24m: 3150 }, 'fleet_captain'],
    [{ qualifyingFlights24m: 3, qualifyingSpendIls24m: 6000 }, 'fleet_captain'],
    [{ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasTenPackTrack: true }, 'fleet_captain'],
    [{ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: true, hasTenPackTrack: true }, 'fleet_captain'],
  ])('resolveCrewRank(%j) -> %s', (input, expected) => {
    expect(resolveCrewRank(input).id).toBe(expected);
  });

  it('resolves Wix points-only tier ranks and parses Wix tier names', () => {
    for (const [pts, rank] of [
      [0, 'cadet'], [1499, 'cadet'], [1500, 'first_officer'], [2750, 'first_officer'],
      [3500, 'captain'], [5999, 'captain'], [6000, 'fleet_captain'], [-100, 'cadet'], [Number.NaN, 'cadet'],
    ] as const) {
      expect(resolveWixPointsTierRank(pts)).toBe(rank);
    }
    for (const [name, rank] of [
      ['Cadet', 'cadet'], ['First Officer', 'first_officer'], ['first_officer', 'first_officer'],
      ['Captain', 'captain'], ['Fleet Captain', 'fleet_captain'], ['fleet-captain', 'fleet_captain'],
      ['', null], ['Unknown Tier', null],
    ] as const) {
      expect(parseWixTierRankName(name)).toBe(rank);
    }
  });

  it('evaluates the 90-day currency window boundaries safely', () => {
    const base = new Date('2026-06-01T12:00:00Z');
    const dayMs = 86_400_000;
    expect(isWithinCurrencyWindow(base, base)).toBe(true);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 45 * dayMs))).toBe(true);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 90 * dayMs))).toBe(true);
    expect(isWithinCurrencyWindow(null, base)).toBe(false);
    expect(isWithinCurrencyWindow(base, new Date(base.getTime() + 90 * dayMs + 1))).toBe(false);
    expect(isWithinCurrencyWindow(new Date(base.getTime() + 1000), base)).toBe(false);
    expect(isWithinCurrencyWindow(new Date('invalid'), base)).toBe(false);
  });
});

describe('earn & redeem calculators', () => {
  it('earns 1× across all 8 eligible packages, applies rank multipliers, caps currency at 2×, and zeros discounted/ineligible orders', () => {
    const eligible: Array<[string, number]> = [
      ['pkg-discovery-30', 450], ['pkg-captain-60', 690], ['pkg-ultimate-90', 850], ['pkg-grand-120', 1200],
      ['pkg-fear-of-flying-90', 850], ['pkg-pro-60', 850], ['pkg-pro-90', 1100], ['pkg-assessment-prep-120', 1350],
    ];
    expect(eligible.map(([id]) => id).sort()).toEqual([...ELIGIBLE_LOYALTY_PACKAGE_IDS].sort());
    for (const [packageId, paidAmountIls] of eligible) expect(earn({ packageId, paidAmountIls })).toBe(paidAmountIls);

    expect(earn({ rankId: 'first_officer' })).toBe(863);
    expect(earn({ rankId: 'captain' })).toBe(1035);
    expect(earn({ packageId: 'pkg-grand-120', paidAmountIls: 1200, rankId: 'fleet_captain' })).toBe(1800);

    for (const rankId of ['cadet', 'first_officer', 'captain', 'fleet_captain'] as const) {
      expect(earn({ rankId, withinCurrencyWindow: true })).toBe(1380);
      expect(earn({ packageId: 'pkg-ultimate-90', paidAmountIls: 850, rankId, withinCurrencyWindow: true })).toBe(1700);
    }

    expect(earn({ rankId: 'fleet_captain', withinCurrencyWindow: true, hasAnyDiscountApplied: true })).toBe(0);
    for (const packageId of ['pkg-promo-45', 'pkg-corporate-crm', 'flight-foundations-5x60', 'pro-interview-3x90', 'gift-card-100', 'voucher-690', '']) {
      expect(earn({ packageId, rankId: 'captain', withinCurrencyWindow: true })).toBe(0);
    }
  });

  it.each<[string, Partial<Parameters<typeof calculateMaxRedeemableIls>[0]>, number]>([
    ['peak below cap', { availableBalanceIls: 1200 }, 120],
    ['peak 30% cap on ₪690', { availableBalanceIls: 5000 }, 207],
    ['offpeak 50% on ₪450', { subtotalIls: 450, isOffPeak: true, packageId: 'pkg-discovery-30' }, 225],
    ['offpeak clamped at ₪300', { isOffPeak: true }, 300],
    ['120m offpeak clamped at ₪300', { subtotalIls: 1200, availableBalanceIls: 27500, isOffPeak: true, packageId: 'pkg-grand-120' }, 300],
    ['120m peak clamped at ₪300', { subtotalIls: 1200, availableBalanceIls: 27500, isOffPeak: false, packageId: 'pkg-grand-120' }, 300],
    ['120m balance below cap', { subtotalIls: 1200, availableBalanceIls: 2500, isOffPeak: true, packageId: 'pkg-grand-120' }, 250],
    ['below 250 pts floor', { availableBalanceIls: 249 }, 0],
    ['exact 250 pts floor', { availableBalanceIls: 250 }, 25],
    ['whole-shekel floor', { availableBalanceIls: 259 }, 25],
    ['no double discount', { subtotalIls: 850, availableBalanceIls: 3000, isOffPeak: true, packageId: 'pkg-ultimate-90', hasOtherOfferApplied: true }, 0],
    ['ineligible promo-45', { isOffPeak: true, packageId: 'pkg-promo-45' }, 0],
    ['ineligible corporate', { isOffPeak: true, packageId: 'pkg-corporate-crm' }, 0],
    ['ineligible track', { isOffPeak: true, packageId: 'flight-foundations-5x60' }, 0],
    ['ineligible gift-card', { isOffPeak: true, packageId: 'gift-card-500' }, 0],
  ])('calculateMaxRedeemableIls: %s -> ₪%i', (_label, overrides, expected) => {
    expect(maxRedeem(overrides)).toBe(expected);
  });

  it('converts direct redeem points and computes Flight Track plan earn accurately', () => {
    for (const [ils, pts] of [[25, 250], [200, 2000], [0, 0], [-50, 0]] as const) {
      expect(pointsRequiredForDirectRedeemIls(ils)).toBe(pts);
    }
    for (const [paidAmountIls, hasAnyDiscountApplied, expected] of [
      [2750, false, 2750], [5950, false, 5950], [2565, false, 2565], [2750.4, false, 2750],
      [2750, true, 0], [5950, true, 0], [0, false, 0], [-2750, false, 0], [Number.NaN, false, 0], [Number.POSITIVE_INFINITY, false, 0],
    ] as const) {
      expect(calculatePlanOrderCreditsEarn({ paidAmountIls, hasAnyDiscountApplied })).toBe(expected);
    }
  });
});

describe('Crew Club 7-locale copy parity, RTL hygiene & fact-lock', () => {
  it('ships complete, non-empty copy across all 7 locales with exact structural parity', () => {
    for (const table of [CREW_CLUB_COPY, CREW_CLUB_PROMO_COPY, CREW_CLUB_NAV_LABEL, DASHBOARD_VOUCHERS_COPY, POINTS_GUIDE_COPY]) {
      expect(Object.keys(table).sort()).toEqual([...LOCALES].sort());
    }
    const enVouchers = DASHBOARD_VOUCHERS_COPY.en;
    const enVoucherKeys = Object.keys(enVouchers).sort() as Array<keyof DashboardVouchersCopy>;
    const shared = new Set<keyof DashboardVouchersCopy>([
      'shareWhatsappCta', 'shareEmailCta', 'whatsappPlaceholder', 'friendEmailPlaceholder', 'emailPlaceholder',
    ]);
    const enGuide = POINTS_GUIDE_COPY.en;
    const enGuideKeys = Object.keys(enGuide).sort() as Array<keyof PointsGuideCopy>;

    for (const lang of LOCALES) {
      const page = getCrewClubCopy(lang);
      const promo = getCrewClubPromoCopy(lang);
      const vouchers = getDashboardVouchersCopy(lang);
      const guide = getPointsGuideCopy(lang);
      expect(getCrewClubNavLabel(lang).trim().length).toBeGreaterThan(0);
      expect(page.earnExamples).toHaveLength(4);
      expect(page.ranks.map((r) => r.id)).toEqual(CREW_RANKS.map((r) => r.id));
      expect(page.redeemPaths).toHaveLength(3);
      expect(page.upgrades.map((u) => u.id)).toEqual(OFFPEAK_UPGRADES.map((u) => u.id));
      expect(page.finePrintItems).toHaveLength(5);
      expect(page.faqs).toHaveLength(5);

      expect(Object.keys(vouchers).sort()).toEqual(enVoucherKeys);
      if (lang !== 'en') {
        for (const key of enVoucherKeys) {
          if (!shared.has(key)) expect(vouchers[key], `${lang}.vouchers.${key}`).not.toBe(enVouchers[key]);
        }
      }
      expect(Object.keys(guide).sort()).toEqual(enGuideKeys);
      expect(guide.triggers.map((t) => t.id)).toEqual(enGuide.triggers.map((t) => t.id));
      expect(guide.highlights.map((h) => h.id)).toEqual(enGuide.highlights.map((h) => h.id));
      expect(Object.keys(guide.rankNames).sort()).toEqual(CREW_RANKS.map((r) => r.id).sort());
      for (const [val, tok] of [
        [guide.checkoutValueHint, '{ils}'], [guide.flightVoucherCta, '{pts}'], [guide.flightVoucherCta, '{ils}'],
        [guide.planVoucherCta, '{pts}'], [guide.planVoucherCta, '{ils}'], [guide.friendGiftCardCta, '{pts}'],
      ] as const) expect(val).toContain(tok);

      const allLeaves = [
        ...collectStrings(page, `${lang}.page`), ...collectStrings(promo, `${lang}.promo`),
        ...collectStrings(vouchers, `${lang}.vouchers`), ...collectStrings(guide, `${lang}.pointsGuide`),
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
      if (lang !== 'he') expect(HEBREW_SCRIPT.test(text), `${keyPath} Hebrew`).toBe(false);
      if (lang !== 'ar') expect(ARABIC_SCRIPT.test(text), `${keyPath} Arabic`).toBe(false);
      if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${keyPath} Eastern digits`).toBe(false);
      if (lang === 'he') expect([...text.matchAll(UNHYPHENATED_HEBREW_PREFIX)].map((m) => m[0].trim()), keyPath).toEqual([]);
      for (const pattern of FORBIDDEN_CLAIMS) expect(pattern.test(text), `${keyPath} matched ${pattern}`).toBe(false);
    }
  });
});
