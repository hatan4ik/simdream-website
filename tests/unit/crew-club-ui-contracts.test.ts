import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    startWixMemberSignIn: vi.fn(),
    refreshWixMemberSession: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { resolveWixPaidAddonIds } from '@/components/booking/hooks/use-booking-extras';
import { buildGuestBenefitsLookup } from '@/components/booking/hooks/use-guest-loyalty-benefits';
import { BidiText } from '@/components/crew-club/BidiText';
import {
  parseLoyaltyAccountResponse as parsePanelLoyaltyAccountResponse,
  resolveConverterRankId,
} from '@/components/crew-club/MemberCrewClubPanel';
import { MemberLedgerList, stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import { MemberRankPerksBar } from '@/components/crew-club/MemberRankPerksBar';
import {
  MemberVoucherConverter,
  acquirePendingIdempotencyKey,
  buildGiftCardConvertPayload,
  parseGiftCardConvertResult,
  resolveCoupon409Error,
  resolveGiftCard409Error,
  shouldClearPendingIdempotencyKey,
} from '@/components/crew-club/MemberVoucherConverter';
import { MemberVouchersTracker } from '@/components/crew-club/MemberVouchersTracker';
import { MemberWingmanReferralCard } from '@/components/crew-club/MemberWingmanReferralCard';
import { buildWingmanMailtoHref, WingmanInviteComposer } from '@/components/crew-club/WingmanInviteComposer';
import { formatCrewDate } from '@/components/crew-club/format-crew-date';
import {
  applyLocalGiftCardCreated,
  applyLocalVoucherCreated,
  parseLoyaltyAccountResponse,
} from '@/components/crew-club/loyalty-account-parser';
import { isValidEmail } from '@/components/crew-club/voucher-converter-helpers';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/translations';
import { getDashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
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

// ---------------------------------------------------------------------------
// MemberVoucherConverter contracts, ledger hygiene & guest benefits copy
// ---------------------------------------------------------------------------

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/;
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
    const parsed = parsePanelLoyaltyAccountResponse({ ...base, couponRank: 'first_officer' });
    expect(parsed?.couponRank).toBe('first_officer');
    expect(resolveConverterRankId(parsed!)).toBe('first_officer');

    const fallback = parsePanelLoyaltyAccountResponse({ ...base, couponRank: 'not-a-valid-rank' });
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

    const gcCopy = { insufficientBalanceError: dashCopy.insufficientBalanceError, giftCardError: 'Gift card conversion failed' };
    expect(resolveGiftCard409Error({ code: 'duplicate-request' }, gcCopy)).toEqual({ message: 'Gift card conversion failed' });
    expect(resolveGiftCard409Error({ code: 'insufficient-balance' }, gcCopy)).toEqual({ message: dashCopy.insufficientBalanceError });
    expect(resolveGiftCard409Error(null, gcCopy)).toEqual({ message: dashCopy.insufficientBalanceError });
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

  it('#11: lazy-loads member-copy and phase2-copy per locale with full key parity and promise caching', async () => {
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
  });
});

// ---------------------------------------------------------------------------
// Crew Club Dashboard UI components & SSR behavior
// ---------------------------------------------------------------------------

describe('Crew Club Dashboard UI fixes', () => {
  it('(a) BidiText wraps in a single <span> and isolates +1 and +54% inside <bdi dir="ltr">', () => {
    const html = renderToStaticMarkup(React.createElement(BidiText, { text: '+1 Annual Off-Peak Upgrade (+54%)' }));
    expect(html.startsWith('<span>')).toBe(true);
    expect(html.endsWith('</span>')).toBe(true);
    expect(html).toContain('<bdi dir="ltr">+1</bdi> Annual');
    expect(html).toContain('<bdi dir="ltr">+54%</bdi>');

    const arHtml = renderToStaticMarkup(React.createElement(BidiText, { text: '+1 ترقية سنوية' }));
    expect(arHtml).toBe('<span><bdi dir="ltr">+1</bdi> ترقية سنوية</span>');
  });

  it('(a2) BidiText keeps "SimDream Crew Club" as a single <bdi dir="ltr"> isolate so RTL never reverses it', () => {
    const heHtml = renderToStaticMarkup(React.createElement(BidiText, { text: 'מועדון SimDream Crew Club' }));
    expect(heHtml).toBe('<span>מועדון <bdi dir="ltr">SimDream Crew Club</bdi></span>');

    const arHtml = renderToStaticMarkup(React.createElement(BidiText, { text: 'عضوية SimDream Crew Club' }));
    expect(arHtml).toBe('<span>عضوية <bdi dir="ltr">SimDream Crew Club</bdi></span>');

    const soloHtml = renderToStaticMarkup(React.createElement(BidiText, { text: 'SimDream Crew Club' }));
    expect(soloHtml).toBe('<span><bdi dir="ltr">SimDream Crew Club</bdi></span>');
  });

  it('(b) MemberRankPerksBar renders +1 Annual with intact whitespace inside a single span child', () => {
    const captain = CREW_RANKS.find((r) => r.id === 'captain')!;
    const html = renderToStaticMarkup(React.createElement(MemberRankPerksBar, { rank: captain, language: 'en' }));
    expect(html).toContain('<span><bdi dir="ltr">+1</bdi> Annual Off-Peak Upgrade (<bdi dir="ltr">60m→90m</bdi>)</span>');
    const plain = html.replace(/<[^>]+>/g, '');
    expect(plain).toContain('+1 Annual Off-Peak Upgrade');
    expect(plain).not.toContain('+1Annual');
  });

  it('(c) WingmanInviteComposer mailto preserves raw @ (never %40) and omits invalid emails', () => {
    const href = buildWingmanMailtoHref('pilot@example.com', 'Fly 737 MAX', 'Join at https://simdream.co.il');
    expect(href).toMatch(/^mailto:pilot@example\.com\?subject=/);
    expect(href).not.toContain('%40');

    const invalidHref = buildWingmanMailtoHref('not-an-email', 'Fly 737 MAX', 'Body');
    expect(invalidHref).toMatch(/^mailto:\?subject=/);

    const html = renderToStaticMarkup(
      React.createElement(WingmanInviteComposer, {
        language: 'en',
        shareUrl: 'https://simdream.co.il/crew-club?ref=CAPT123',
        friendDiscountIls: 50,
      })
    );
    expect(html).toContain('data-wingman-send-email');
    expect(html).toContain('mailto:?subject=');
  });

  it('(d) MemberWingmanReferralCard renders unavailable notice when status is null or code is missing (never empty)', () => {
    const vCopy = getDashboardVouchersCopy('en');
    const nullHtml = renderToStaticMarkup(
      React.createElement(MemberWingmanReferralCard, { language: 'en', prefetchedStatus: null })
    );
    expect(nullHtml).toContain('data-wingman-referral-card');
    expect(nullHtml).toContain('data-wingman-unavailable');
    expect(nullHtml.replace(/<[^>]+>/g, '')).toContain(vCopy.referralUnavailableNotice);

    const missingCodeHtml = renderToStaticMarkup(
      React.createElement(MemberWingmanReferralCard, {
        language: 'en',
        prefetchedStatus: {
          unlocked: true,
          referralCode: null,
          annualRewardedCount: 0,
          pendingCount: 0,
          annualCap: 5,
          friendDiscountIls: 50,
          referrerGiftCardIls: 100,
          minFlightMinutes: 60,
        },
      })
    );
    expect(missingCodeHtml).toContain('data-wingman-unavailable');
    expect(missingCodeHtml).not.toContain('data-wingman-locked');

    const lockedHtml = renderToStaticMarkup(
      React.createElement(MemberWingmanReferralCard, {
        language: 'en',
        prefetchedStatus: {
          unlocked: false,
          referralCode: null,
          annualRewardedCount: 0,
          pendingCount: 0,
          annualCap: 5,
          friendDiscountIls: 50,
          referrerGiftCardIls: 100,
          minFlightMinutes: 60,
        },
      })
    );
    expect(lockedHtml).toContain('data-wingman-locked');
  });

  it('(e) MemberVouchersTracker sorts gift cards active-first/newest-first, handles scope other, adds aria-labels, and isolates sender emails', () => {
    const vCopy = getDashboardVouchersCopy('he');
    const html = renderToStaticMarkup(
      React.createElement(MemberVouchersTracker, {
        language: 'he',
        memberEmail: 'pilot@example.com',
        vouchers: [
          { id: 'v1', code: 'FLT-100', amountIls: 100, scope: 'flight', status: 'ACTIVE' },
          { id: 'v2', code: 'MISC-0', amountIls: 0, scope: 'other', status: 'ACTIVE' },
        ],
        giftCards: [
          {
            id: 'gc-used',
            codeSuffix: '1111',
            initialValueIls: 200,
            balanceIls: 0,
            disabled: false,
            recipientEmail: 'pilot@example.com',
            createdAt: '2026-12-09T10:00:00.000Z',
          },
          {
            id: 'gc-active-old',
            codeSuffix: '2222',
            initialValueIls: 200,
            balanceIls: 200,
            disabled: false,
            recipientEmail: 'pilot@example.com',
            senderEmail: 'wingman@example.com',
            createdAt: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'gc-active-new',
            codeSuffix: '3333',
            initialValueIls: 100,
            balanceIls: 100,
            disabled: false,
            recipientEmail: 'pilot@example.com',
            createdAt: '2026-12-08T10:00:00.000Z',
          },
        ],
      })
    );

    // Active-first then newest-first order: 3333 -> 2222 -> 1111
    const idx3333 = html.indexOf('****-3333');
    const idx2222 = html.indexOf('****-2222');
    const idx1111 = html.indexOf('****-1111');
    expect(idx3333).toBeGreaterThan(-1);
    expect(idx3333).toBeLessThan(idx2222);
    expect(idx2222).toBeLessThan(idx1111);

    // scope: 'other' uses otherVoucherLabel, hides ₪0 in the voucher list, and omits /book redeem link
    const vouchersSectionHtml = html.split('data-crew-club-giftcards-list')[0] ?? '';
    expect(vouchersSectionHtml).toContain(vCopy.otherVoucherLabel);
    expect(vouchersSectionHtml).not.toContain('₪0');
    expect(vouchersSectionHtml).not.toContain('voucher=MISC-0');

    // Inactive self-owned gift card hides receivedForYouLabel ("עבורכם · הקוד המלא נשלח במייל")
    const usedCardChunk = html.slice(idx1111);
    expect(usedCardChunk).not.toContain(vCopy.receivedForYouLabel);

    // Per-voucher aria-labels
    expect(html).toContain(`aria-label="${vCopy.redeemVoucherCta} (FLT-100)"`);
    expect(html).toContain(`aria-label="${vCopy.copyCodeCta} (FLT-100)"`);
    expect(html).toContain(`aria-label="${vCopy.shareWhatsappCta} (FLT-100)"`);
    expect(html).toContain(`aria-label="${vCopy.shareEmailCta} (FLT-100)"`);

    // Sender email isolated in <bdi dir="ltr"> and Use now link rendered for active self-owned gift card
    expect(html).toContain('<bdi dir="ltr" class="text-slate-300">wingman@example.com</bdi>');
    expect(html).toContain(`aria-label="${vCopy.redeemVoucherCta} (****-3333)"`);
    expect(html).not.toContain(`aria-label="${vCopy.redeemVoucherCta} (****-1111)"`);

    // Collapses > 5 gift cards behind Show all toggle
    const manyGiftCards = Array.from({ length: 7 }, (_, idx) => ({
      id: `gc-many-${idx}`,
      codeSuffix: String(4000 + idx),
      initialValueIls: 200,
      balanceIls: 200,
      createdAt: `2026-12-0${idx + 1}T10:00:00.000Z`,
    }));
    const manyHtml = renderToStaticMarkup(
      React.createElement(MemberVouchersTracker, {
        language: 'en',
        vouchers: [],
        giftCards: manyGiftCards,
      })
    );
    expect(manyHtml.match(/data-crew-club-giftcard-row/g)).toHaveLength(5);
    expect(manyHtml).toContain('data-crew-club-giftcards-toggle');
    expect(manyHtml).toContain('Show all (7)');
  });

  it('(e2) loyalty-account-parser preserves scope other, defaults missing amountIls to 0, and prepends optimistic ledger rows', () => {
    const captain = CREW_RANKS.find((r) => r.id === 'captain')!;
    const parsed = parseLoyaltyAccountResponse({
      enabled: true,
      accountId: 'acc-1',
      balanceIls: 2500,
      totalEarnedIls: 2500,
      rank: captain,
      nextRank: null,
      qualifyingFlights24m: 3,
      qualifyingSpendIls24m: 3500,
      withinCurrencyWindow: false,
      currencyWindowEndsAt: null,
      recentTransactions: [],
      vouchers: [{ id: 'v-other', code: 'CUSTOM-1', scope: 'other', status: 'ACTIVE' }],
    });
    expect(parsed?.vouchers).toEqual([
      { id: 'v-other', code: 'CUSTOM-1', amountIls: 0, scope: 'other', status: 'ACTIVE' },
    ]);

    const afterVoucher = applyLocalVoucherCreated(
      parsed!,
      { id: 'v-new', code: 'FLT-50', amountIls: 50, scope: 'flight' },
      600,
      { flightVoucherLabel: 'Flight Voucher', planVoucherLabel: 'Flight Track Voucher' }
    );
    expect(afterVoucher.recentTransactions[0]).toMatchObject({ type: 'REDEEM', amountIls: 600 });

    const afterGc = applyLocalGiftCardCreated(
      afterVoucher,
      { id: 'gc-1', codeSuffix: '9999', amountIls: 200, recipientEmail: 'friend@example.com' },
      { email: 'pilot@example.com', fullName: 'Pilot' },
      '₪200 Friend Gift Card'
    );
    expect(afterGc.recentTransactions[0]).toMatchObject({ type: 'REDEEM', amountIls: 2200 });
    expect(isValidEmail('friend@example.com')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);
  });

  it('(f) MemberLedgerList renders showAllLabel toggle when transactions exceed 8 rows', () => {
    const transactions = Array.from({ length: 12 }, (_, idx) => ({
      id: `tx-${idx}`,
      type: 'EARN' as const,
      amountIls: 100,
      description: `Flight #${idx + 1}`,
      createdAt: `2026-11-${String(idx + 1).padStart(2, '0')}T10:00:00.000Z`,
    }));

    const html = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions, language: 'en' }));
    expect(html.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
    expect(html).toContain('data-crew-club-ledger-toggle');
    expect(html).toContain('Show all (12)');
  });

  it('(g) MemberVoucherConverter shows deficit hints, direct checkout hint (>=250 pts), and couponRank mismatch explanation', () => {
    const vCopy = getDashboardVouchersCopy('en');
    const html = renderToStaticMarkup(
      React.createElement(MemberVoucherConverter, {
        language: 'en',
        balanceIls: 400,
        rankId: 'first_officer',
        memberRankId: 'captain',
        copy: CREW_CLUB_MEMBER_COPY_EN.dashboard,
        onBalanceUpdated: vi.fn(),
      })
    );

    const plain = html.replace(/<[^>]+>/g, '');
    // Explains couponRank !== rank.id
    expect(html).toContain('data-voucher-tier-note');
    expect(plain).toContain('0 / 1,500 / 3,500 / 6,000');
    // Shows exact deficits for First Officer flight (1,000 - 400 = 600), plan (2,700 - 400 = 2,300), gift card (2,200 - 400 = 1,800)
    expect(html).toContain('data-voucher-deficit');
    expect(plain).toContain('+600 pts needed');
    expect(plain).toContain('+2,300 pts needed');
    expect(html).toContain('data-gift-card-deficit');
    expect(plain).toContain('+1,800 pts needed');
    // Direct checkout hint shown because balanceIls >= 250
    expect(html).toContain('data-direct-checkout-hint');
    expect(plain).toContain(vCopy.directCheckoutAvailableHint);
    // No dead 30-day cooldown banner
    expect(html).not.toContain('data-gift-card-cooldown');
  });

  it('(h) MemberVoucherConverter keeps the Friend Gift Card form mounted while submitting and blocks double-submit', async () => {
    vi.resetModules();
    const vCopy = getDashboardVouchersCopy('en');
    const states: unknown[] = [];
    const refs: Array<{ current: unknown }> = [];
    let stateIndex = 0;
    let refIndex = 0;

    let resolveAuthHeaders!: (headers: HeadersInit) => void;
    const getAuthHeaders = vi.fn(
      () =>
        new Promise<HeadersInit>((resolve) => {
          resolveAuthHeaders = resolve;
        })
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          giftCard: { id: 'gc-1', code: 'GC-NEW', codeSuffix: '1234', amountIls: 200, emailSent: true },
          remainingBalanceIls: 300,
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    vi.doMock('react', async () => {
      const actual = await vi.importActual<typeof import('react')>('react');
      return {
        ...actual,
        default: actual,
        useState: (initial: unknown) => {
          const idx = stateIndex++;
          if (!(idx in states)) states[idx] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
          const setter = (next: unknown) => {
            states[idx] = typeof next === 'function' ? (next as (prev: unknown) => unknown)(states[idx]) : next;
          };
          return [states[idx], setter];
        },
        useRef: (initial: unknown) => {
          const idx = refIndex++;
          if (!(idx in refs)) refs[idx] = { current: initial };
          return refs[idx];
        },
        useEffect: () => undefined,
      };
    });

    type ElementNode = { type: unknown; props?: Record<string, unknown> };
    const findElement = (node: unknown, predicate: (el: ElementNode) => boolean): ElementNode | null => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) {
        for (const child of node) {
          const hit = findElement(child, predicate);
          if (hit) return hit;
        }
        return null;
      }
      const el = node as ElementNode;
      if (predicate(el)) return el;
      return el.props?.children ? findElement(el.props.children, predicate) : null;
    };

    try {
      const { MemberVoucherConverter: FreshConverter } = await import('@/components/crew-club/MemberVoucherConverter');
      const renderTree = () => {
        stateIndex = 0;
        refIndex = 0;
        return FreshConverter({
          language: 'en',
          balanceIls: 2500,
          rankId: 'captain',
          copy: CREW_CLUB_MEMBER_COPY_EN.dashboard,
          vouchersCopy: vCopy,
          getAuthHeaders,
          onBalanceUpdated: vi.fn(),
        });
      };

      // Open the Friend Gift Card form
      const closedTree = renderTree();
      const toggleBtn = findElement(closedTree, (el) => el.props?.['aria-expanded'] === false);
      expect(toggleBtn).not.toBeNull();
      (toggleBtn!.props!.onClick as () => void)();

      const openTree = renderTree();
      const formEl = findElement(openTree, (el) => el.props?.['data-gift-card-form'] === true);
      expect(formEl).not.toBeNull();

      // Trigger two synchronous submits before getAuthHeaders resolves
      const onSubmit = formEl!.props!.onSubmit as (event: { preventDefault: () => void }) => void;
      onSubmit({ preventDefault: vi.fn() });
      onSubmit({ preventDefault: vi.fn() });
      expect(getAuthHeaders).toHaveBeenCalledTimes(1);

      // Re-render while issuingGiftCard === true: form MUST remain mounted with disabled submit + sendingLabel
      const submittingTree = renderTree();
      const stillMountedForm = findElement(submittingTree, (el) => el.props?.['data-gift-card-form'] === true);
      expect(stillMountedForm).not.toBeNull();
      const submitBtn = findElement(stillMountedForm, (el) => el.props?.type === 'submit');
      expect(submitBtn?.props?.disabled).toBe(true);
      expect(JSON.stringify(submitBtn)).toContain(vCopy.sendingLabel);

      // Resolve in-flight submit
      resolveAuthHeaders({ Authorization: 'Bearer tok' });
      await new Promise((r) => setTimeout(r, 0));
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock('react');
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
