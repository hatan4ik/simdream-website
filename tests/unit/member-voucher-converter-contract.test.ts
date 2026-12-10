import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  acquirePendingIdempotencyKey,
  buildGiftCardConvertPayload,
  parseGiftCardConvertResult,
  resolveCoupon409Error,
  resolveGiftCard409Error,
  shouldClearPendingIdempotencyKey,
} from '@/components/crew-club/MemberVoucherConverter';
import {
  parseLoyaltyAccountResponse,
  resolveConverterRankId,
} from '@/components/crew-club/MemberCrewClubPanel';
import { stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import { formatCrewDate } from '@/components/crew-club/format-crew-date';
import { resolveWixPaidAddonIds } from '@/components/booking/hooks/use-booking-extras';
import { buildGuestBenefitsLookup } from '@/components/booking/hooks/use-guest-loyalty-benefits';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  formatGuestBenefitKinds,
  getGuestBenefitsCopy,
  GUEST_BENEFITS_COPY,
} from '@/lib/loyalty/guest-benefits-copy';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { loadCrewClubPhase2Copy } from '@/lib/loyalty/load-phase2-copy';
import {
  CREW_RANKS,
  EXTRA_JUMPSEAT_ADDON_ID,
  FRIEND_GIFTCARD_CONVERSION_ILS,
  isUpgradeEligibleForSelection,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { CREW_CLUB_PHASE2_COPY_EN } from '@/lib/loyalty/phase2-copy/en';
import { CONVERTER_SHORT_LABELS, getConverterShortLabels, getPtsUnit } from '@/lib/loyalty/points-unit';
import { resolveMissionUpgradePromo } from '@/lib/scheduler/mission-upgrade-promo';
import type { Language } from '@/lib/i18n/translations';
import { REPO_ROOT } from './_support/source';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const EASTERN_ARABIC_DIGITS = /[٠-٩]/;
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/;

describe('Audit #1: MemberVoucherConverter Friend Gift Card API contract', () => {
  it('builds the exact POST /api/loyalty/convert-gift-card request payload', () => {
    const payload = buildGiftCardConvertPayload({
      friendName: '  Dana Levi  ',
      friendEmail: ' dana@example.com ',
      personalMessage: '  Happy flying!  ',
      idempotencyKey: 'idem-key-1234',
    });

    expect(payload).toEqual({
      amountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
      idempotencyKey: 'idem-key-1234',
      friendName: 'Dana Levi',
      friendEmail: 'dana@example.com',
      personalMessage: 'Happy flying!',
    });
    expect(payload).not.toHaveProperty('recipientName');
    expect(payload).not.toHaveProperty('recipientEmail');
  });

  it('omits blank optional fields while always sending amountIls and idempotencyKey', () => {
    const payload = buildGiftCardConvertPayload({
      friendName: '   ',
      friendEmail: '',
      personalMessage: '  ',
    });

    expect(payload.amountIls).toBe(FRIEND_GIFTCARD_CONVERSION_ILS);
    expect(payload.idempotencyKey.length).toBeGreaterThanOrEqual(8);
    expect(payload).not.toHaveProperty('friendName');
    expect(payload).not.toHaveProperty('friendEmail');
    expect(payload).not.toHaveProperty('personalMessage');
  });

  it('reads giftCardId (or id fallback) and preserves submitted recipient details when omitted by API', () => {
    const parsed = parseGiftCardConvertResult(
      {
        giftCardId: 'wix-gc-987',
        code: 'SIMDREAM-GC-4321',
        codeSuffix: '4321',
        amountIls: 200,
        pointsSpent: 2200,
        emailSent: true,
        remainingBalanceIls: 450,
        nextEligibleAt: '2026-12-01T00:00:00.000Z',
      },
      { friendName: 'Dana Levi', friendEmail: 'dana@example.com' }
    );

    expect(parsed).toEqual({
      remainingBalanceIls: 450,
      result: {
        id: 'wix-gc-987',
        code: 'SIMDREAM-GC-4321',
        codeSuffix: '4321',
        amountIls: 200,
        recipientEmail: 'dana@example.com',
        recipientName: 'Dana Levi',
        emailSent: true,
        nextEligibleAt: '2026-12-01T00:00:00.000Z',
      },
    });

    const fallbackId = parseGiftCardConvertResult({
      id: 'legacy-gc-111',
      code: 'GC-9999',
      remainingBalanceIls: 0,
    });
    expect(fallbackId?.result.id).toBe('legacy-gc-111');
    expect(fallbackId?.result.codeSuffix).toBe('9999');
    expect(fallbackId?.result.codeObfuscated).toBeUndefined();

    const masked = parseGiftCardConvertResult({
      giftCardId: 'wix-gc-masked',
      code: '************4444',
      codeSuffix: '4444',
      remainingBalanceIls: 300,
    });
    expect(masked?.result.codeObfuscated).toBe(true);
    expect(masked?.result.codeSuffix).toBe('4444');
    expect(parseGiftCardConvertResult({ code: 'GC-9999' })).toBeNull();
  });
});

describe('Audit #14: MemberLedgerList internal tag stripping', () => {
  it('strips all backend correlation and idempotency tags while preserving readable descriptions', () => {
    const cases: Array<[string, string]> = [
      ['Flight Booking Completed [order:ord-123] [hold-settled:abc123]', 'Flight Booking Completed'],
      ['Checkout Hold [hold:h12345] [hold-release:r67890]', 'Checkout Hold'],
      ['Friend Gift Card ₪200 [gc-conv:abcdef123456]', 'Friend Gift Card ₪200'],
      ['Flight Voucher ₪100 [conv:998877665544]', 'Flight Voucher ₪100'],
      ['Wingman Reward [wingman-gc:w1] [ref:CAPT123]', 'Wingman Reward'],
      ['Points Restored [restore:res-1] [revoke:rev-2]', 'Points Restored'],
      ['  [ORDER:UPPER-9] Bonus Flight Points  ', 'Bonus Flight Points'],
    ];

    for (const [input, expected] of cases) {
      expect(stripInternalLedgerTags(input)).toBe(expected);
    }
  });
});

describe('Audit #4: wixPaidAddonIds filtering prevents ₪0 offpeak_module burn', () => {
  const captain60 = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-captain-60')!;
  const pro60 = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-pro-60')!;

  it('excludes bundled recreational mission modules so offpeak_module is not offered for ₪0 off', () => {
    const selected = ['addon-cold-dark'];
    const promo = resolveMissionUpgradePromo({
      pkg: captain60,
      selectedAddonIds: selected,
      availableAddons: FLIGHT_ADDONS,
    });

    expect(promo.isPromoActive).toBe(true);
    expect(promo.bundledMissionAddonIds).toEqual(['addon-cold-dark']);
    expect(promo.standalonePaidAddonIds).toEqual([]);

    const wixPaidAddonIds = resolveWixPaidAddonIds(selected, promo);
    expect(wixPaidAddonIds).toEqual([]);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: promo.effectivePackageId,
        isOffPeak: true,
        selectedAddonIds: wixPaidAddonIds,
      })
    ).toBe(false);
  });

  it('retains standalone paid add-ons like extra jumpseat alongside a bundled mission module', () => {
    const selected = ['addon-xwind-ifr', EXTRA_JUMPSEAT_ADDON_ID];
    const promo = resolveMissionUpgradePromo({
      pkg: captain60,
      selectedAddonIds: selected,
      availableAddons: FLIGHT_ADDONS,
    });

    const wixPaidAddonIds = resolveWixPaidAddonIds(selected, promo);
    expect(wixPaidAddonIds).toEqual([EXTRA_JUMPSEAT_ADDON_ID]);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'extra_jumpseat',
        packageId: promo.effectivePackageId,
        isOffPeak: true,
        selectedAddonIds: wixPaidAddonIds,
      })
    ).toBe(true);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: promo.effectivePackageId,
        isOffPeak: true,
        selectedAddonIds: wixPaidAddonIds,
      })
    ).toBe(false);
  });

  it('keeps unbundled mission modules eligible when promo bump-up is inactive (e.g. PRO sessions)', () => {
    const selected = ['addon-cold-dark'];
    const promo = resolveMissionUpgradePromo({
      pkg: pro60,
      selectedAddonIds: selected,
      availableAddons: FLIGHT_ADDONS,
    });

    expect(promo.isPromoActive).toBe(false);
    const wixPaidAddonIds = resolveWixPaidAddonIds(selected, promo);
    expect(wixPaidAddonIds).toEqual(['addon-cold-dark']);
    expect(
      isUpgradeEligibleForSelection({
        upgradeId: 'offpeak_module',
        packageId: pro60.id,
        isOffPeak: true,
        selectedAddonIds: wixPaidAddonIds,
      })
    ).toBe(true);
  });
});

describe('Audit #12 & #18: lightweight points-unit leaf and cached Crew Club date formatter', () => {
  it('provides all 7 locales in CONVERTER_SHORT_LABELS with consistent placeholders', () => {
    expect(Object.keys(CONVERTER_SHORT_LABELS).sort()).toEqual([...ALL_LANGUAGES].sort());
    for (const lang of ALL_LANGUAGES) {
      const labels = getConverterShortLabels(lang);
      expect(getPtsUnit(lang)).toBe(labels.ptsUnit);
      expect(labels.ptsUnit.trim().length).toBeGreaterThan(0);
      expect(labels.checkoutValueHint).toContain('{ils}');
      expect(labels.flightVoucherCta).toContain('{pts}');
      expect(labels.flightVoucherCta).toContain('{ils}');
      expect(labels.planVoucherCta).toContain('{pts}');
      expect(labels.planVoucherCta).toContain('{ils}');
      expect(labels.friendGiftCardCta).toContain('{pts}');
    }
  });

  it('formats ISO dates in all 7 locales with Western Latin digits for Arabic', () => {
    for (const lang of ALL_LANGUAGES) {
      const formatted = formatCrewDate('2026-11-15T12:00:00.000Z', lang);
      expect(formatted.length).toBeGreaterThan(4);
      expect(formatted).toContain('2026');
      if (lang === 'ar') {
        expect(EASTERN_ARABIC_DIGITS.test(formatted)).toBe(false);
      }
    }
    expect(formatCrewDate('', 'en')).toBe('');
    expect(formatCrewDate(null, 'he')).toBe('');
    expect(formatCrewDate('not-a-date-string', 'en')).toBe('not-a-date');
  });
});

describe('Part 2: Guest loyalty benefits 7-locale copy parity and lookup normalization', () => {
  it('ships complete, script-pure 7-locale copy with matching placeholders', () => {
    expect(Object.keys(GUEST_BENEFITS_COPY).sort()).toEqual([...ALL_LANGUAGES].sort());

    for (const lang of ALL_LANGUAGES) {
      const copy = getGuestBenefitsCopy(lang);
      const strings = [
        copy.badge,
        copy.title,
        copy.body,
        copy.kinds.points,
        copy.kinds.vouchers,
        copy.kinds.rank_perks,
        copy.signInCta,
        copy.signingInLabel,
        copy.existingCustomerSignInCta,
      ];

      expect(copy.body).toContain('{kinds}');
      for (const value of strings) {
        expect(value.trim().length, `${lang} has empty string`).toBeGreaterThan(0);
        if (lang !== 'he') expect(HEBREW.test(value), `${lang} leaked Hebrew: ${value}`).toBe(false);
        if (lang !== 'ar') expect(ARABIC.test(value), `${lang} leaked Arabic: ${value}`).toBe(false);
        if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(value), `ar Eastern digits: ${value}`).toBe(false);
        if (lang === 'he') {
          expect(UNHYPHENATED_HEBREW_PREFIX.test(value), `he unhyphenated prefix: ${value}`).toBe(false);
        }
      }

      const formattedAll = formatGuestBenefitKinds(['rank_perks', 'points', 'vouchers', 'points'], copy);
      expect(formattedAll).toContain(copy.kinds.points);
      expect(formattedAll).toContain(copy.kinds.vouchers);
      expect(formattedAll).toContain(copy.kinds.rank_perks);
      expect(formatGuestBenefitKinds(['points'], copy)).toBe(copy.kinds.points);
      expect(formatGuestBenefitKinds([], copy)).toBe('');
    }
  });

  it('triggers lookup only for valid email or 9+ digit phone and normalizes dedupe keys', () => {
    expect(buildGuestBenefitsLookup('', '')).toBeNull();
    expect(buildGuestBenefitsLookup('not-an-email', '050-123')).toBeNull();

    const byEmail = buildGuestBenefitsLookup('  Pilot@Example.COM ', '123');
    expect(byEmail).toEqual({
      key: 'pilot@example.com|',
      body: { email: 'pilot@example.com' },
    });

    const byPhone = buildGuestBenefitsLookup('bad', '+972-50-123-4567');
    expect(byPhone).toEqual({
      key: '|972501234567',
      body: { phone: '+972-50-123-4567' },
    });

    const both = buildGuestBenefitsLookup('Pilot@Example.COM', '050-123-4567');
    expect(both).toEqual({
      key: 'pilot@example.com|0501234567',
      body: { email: 'pilot@example.com', phone: '050-123-4567' },
    });
  });
});

describe('Round-15 Audit fixes (#1, #11, #14, #15, #17)', () => {
  it('#1: parses string couponRank from /api/loyalty/account snapshot and prefers it over rank.id', () => {
    const captainRank = CREW_RANKS.find((r) => r.id === 'captain')!;
    const base = {
      enabled: true, accountId: 'acc-1', balanceIls: 900, totalEarnedIls: 1500, rank: captainRank,
      nextRank: null, qualifyingFlights24m: 4, qualifyingSpendIls24m: 4000,
      withinCurrencyWindow: true, currencyWindowEndsAt: '2026-12-01', recentTransactions: [],
    };
    const parsed = parseLoyaltyAccountResponse({ ...base, couponRank: 'first_officer' });
    expect(parsed?.couponRank).toBe('first_officer');
    expect(resolveConverterRankId(parsed!)).toBe('first_officer');

    const fallback = parseLoyaltyAccountResponse({ ...base, couponRank: 'not-a-valid-rank' });
    expect(fallback?.couponRank).toBeUndefined();
    expect(resolveConverterRankId(fallback!)).toBe('captain');
  });

  it('#14: formats bare YYYY-MM-DD in UTC (no backward shift) and full ISO timestamps in Asia/Jerusalem', () => {
    const bare = formatCrewDate('2026-12-01', 'en');
    expect(bare).toContain('2026');
    expect(bare).toMatch(/\b1\b/);
    expect(bare).toMatch(/Dec/i);
    expect(bare).not.toMatch(/Nov/i);

    const lateUtc = formatCrewDate('2026-12-01T22:30:00Z', 'en');
    expect(lateUtc).toContain('2026');
    expect(lateUtc).toMatch(/\b2\b/);
    expect(lateUtc).toMatch(/Dec/i);
  });

  it('#15: maps 409 duplicate-request to generic retry copy instead of insufficient balance', () => {
    const dashCopy = CREW_CLUB_MEMBER_COPY_EN.dashboard;
    expect(resolveCoupon409Error({ code: 'duplicate-request' }, dashCopy)).toBe(dashCopy.convertError);
    expect(resolveCoupon409Error({ code: 'insufficient-balance' }, dashCopy)).toBe(dashCopy.insufficientBalanceError);
    expect(resolveCoupon409Error(null, dashCopy)).toBe(dashCopy.insufficientBalanceError);

    const gcCopy = { insufficientBalanceError: dashCopy.insufficientBalanceError, giftCardError: 'Gift card conversion failed', cooldownNotice: 'Available again on {date}' };
    expect(resolveGiftCard409Error({ code: 'duplicate-request' }, gcCopy, 'en')).toEqual({ message: 'Gift card conversion failed' });
    expect(resolveGiftCard409Error({ code: 'insufficient-balance' }, gcCopy, 'en')).toEqual({ message: dashCopy.insufficientBalanceError });
    const cooldown = resolveGiftCard409Error({ nextEligibleAt: '2026-12-01' }, gcCopy, 'en');
    expect(cooldown.cooldownAt).toBe('2026-12-01');
    expect(cooldown.message).toMatch(/Dec/i);
    expect(cooldown.message).toMatch(/\b1\b/);
  });

  it('#17: reuses pending idempotencyKey across network/5xx retries and clears only on 2xx/4xx or scope switch', () => {
    let seq = 0;
    const makeKey = () => `idem-test-key-${++seq}`;
    const first = acquirePendingIdempotencyKey(null, 'flight:100', makeKey);
    expect(first).toEqual({ actionKey: 'flight:100', idempotencyKey: 'idem-test-key-1' });
    expect(shouldClearPendingIdempotencyKey(null)).toBe(false);
    expect(shouldClearPendingIdempotencyKey(503)).toBe(false);
    expect(shouldClearPendingIdempotencyKey(500)).toBe(false);
    expect(acquirePendingIdempotencyKey(first, 'flight:100', makeKey).idempotencyKey).toBe('idem-test-key-1');
    expect(acquirePendingIdempotencyKey(first, 'plan:400', makeKey)).toEqual({ actionKey: 'plan:400', idempotencyKey: 'idem-test-key-2' });
    expect(shouldClearPendingIdempotencyKey(200)).toBe(true);
    expect(shouldClearPendingIdempotencyKey(409)).toBe(true);
    expect(shouldClearPendingIdempotencyKey(400)).toBe(true);
  });

  it('#11: lazy-loads member-copy and phase2-copy per locale and keeps client components off 7-locale barrels', async () => {
    const memberKeys = Object.keys(CREW_CLUB_MEMBER_COPY_EN).sort();
    const phase2Keys = Object.keys(CREW_CLUB_PHASE2_COPY_EN).sort();
    for (const lang of ALL_LANGUAGES) {
      const [memberA, memberB] = await Promise.all([loadCrewClubMemberCopy(lang), loadCrewClubMemberCopy(lang)]);
      expect(Object.keys(memberA).sort()).toEqual(memberKeys);
      if (lang === 'en') expect(memberA).toEqual(CREW_CLUB_MEMBER_COPY_EN);
      expect(memberB).toBe(memberA);
      const [phase2A, phase2B] = await Promise.all([loadCrewClubPhase2Copy(lang), loadCrewClubPhase2Copy(lang)]);
      expect(Object.keys(phase2A).sort()).toEqual(phase2Keys);
      if (lang === 'en') expect(phase2A).toEqual(CREW_CLUB_PHASE2_COPY_EN);
      expect(phase2B).toBe(phase2A);
    }
    const clientFiles = [
      'components/crew-club/MemberCrewClubPanel.tsx', 'components/crew-club/MemberVoucherConverter.tsx',
      'components/crew-club/WingmanFriendClaimCard.tsx', 'components/crew-club/MemberRankPerksBar.tsx',
      'components/crew-club/MemberLedgerList.tsx', 'components/crew-club/MemberWingmanReferralCard.tsx',
      'components/booking/LoyaltyRedeemToggle.tsx', 'components/booking/GuestCrewClubPrompt.tsx',
      'components/booking/hooks/use-booking-loyalty.ts',
    ];
    for (const relPath of clientFiles) {
      const src = readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
      expect(src, `${relPath} must not statically import member-copy barrel`).not.toMatch(/from\s+['"]@\/lib\/loyalty\/member-copy['"]/);
      expect(src, `${relPath} must not statically import phase2-copy barrel`).not.toMatch(/from\s+['"]@\/lib\/loyalty\/phase2-copy['"]/);
    }
  });
});
