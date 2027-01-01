import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { stubFetchSequence } from './_support/fetch-stub';
import { findEl, withMockedReact } from './_support/react-hook-harness';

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
import { OPENS_IN_NEW_TAB_LABELS } from '@/lib/i18n/opens-in-new-tab';
import { buildGuestBenefitsLookup } from '@/components/booking/hooks/use-guest-loyalty-benefits';
import { BidiText } from '@/components/ui/BidiText';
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
  applyLocalSocialClaim,
  applyLocalVoucherCreated,
  parseLoyaltyAccountResponse,
} from '@/components/crew-club/loyalty-account-parser';
import {
  CrewClubEarnCalculator,
  EARN_CALCULATOR_OPTIONS,
  computeEarnCalculatorResult,
} from '@/components/crew-club/CrewClubEarnCalculator';
import { CrewClubPointsGuideSection } from '@/components/crew-club/CrewClubPointsGuideSection';
import { MemberSocialFollowCard } from '@/components/crew-club/MemberSocialFollowCard';
import { isValidEmail } from '@/components/crew-club/voucher-converter-helpers';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { formatGuestBenefitKindsList } from '@/lib/i18n/booking-scheduler-meta';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import { DASHBOARD_VOUCHERS_COPY } from '@/lib/loyalty/dashboard-vouchers-copy';
import { GUEST_BENEFITS_COPY } from '@/lib/loyalty/guest-benefits-copy';
import {
  CREW_RANKS,
  EXTRA_JUMPSEAT_ADDON_ID,
  FRIEND_GIFTCARD_CONVERSION_ILS,
  extractClaimedSocialChannels,
  isUpgradeEligibleForSelection,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_COPY } from '@/lib/loyalty/crew-club-copy';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
import { CREW_CLUB_PHASE2_COPY } from '@/lib/loyalty/phase2-copy';
import { POINTS_GUIDE_COPY } from '@/lib/loyalty/points-guide-copy';
import { CONVERTER_SHORT_LABELS, getConverterShortLabels, getPtsUnit } from '@/lib/loyalty/points-unit';
import { resolveMissionUpgradePromo } from '@/lib/scheduler/mission-upgrade-promo';
import {
  ALL_LANGUAGES,
  ARABIC_RE as ARABIC,
  EASTERN_ARABIC_DIGITS_RE as EASTERN_ARABIC_DIGITS,
  HEBREW_RE as HEBREW,
  UNHYPHENATED_HEBREW_PREFIX_RE,
} from './_support/i18n-helpers';

const CAPTAIN_RANK = CREW_RANKS.find((r) => r.id === 'captain')!;
const renderStatic = <P extends object>(Comp: React.ComponentType<P>, props: P) =>
  renderToStaticMarkup(React.createElement(Comp, props));

const makeAccountSnapshot = (overrides: Record<string, unknown> = {}) => ({
  enabled: true,
  accountId: 'acc-1',
  balanceIls: 900,
  totalEarnedIls: 1500,
  rank: CAPTAIN_RANK,
  nextRank: null,
  qualifyingFlights24m: 4,
  qualifyingSpendIls24m: 4000,
  withinCurrencyWindow: true,
  currencyWindowEndsAt: '2026-12-01',
  recentTransactions: [],
  ...overrides,
});

const makeWingmanStatus = (overrides: Partial<{ unlocked: boolean; referralCode: string | null }> = {}) => ({
  unlocked: true,
  referralCode: null,
  annualRewardedCount: 0,
  pendingCount: 0,
  annualCap: 5,
  friendDiscountIls: 50,
  referrerGiftCardIls: 100,
  minFlightMinutes: 60,
  ...overrides,
});

describe('Audit #1: MemberVoucherConverter Friend Gift Card API contract', () => {
  it('builds POST /api/loyalty/convert-gift-card payloads and omits blank optional fields', () => {
    const full = buildGiftCardConvertPayload({ friendName: '  Dana Levi  ', friendEmail: ' dana@example.com ', personalMessage: '  Happy flying!  ', idempotencyKey: 'idem-key-1234' });
    expect(full).toEqual({
      amountIls: FRIEND_GIFTCARD_CONVERSION_ILS, idempotencyKey: 'idem-key-1234',
      friendName: 'Dana Levi', friendEmail: 'dana@example.com', personalMessage: 'Happy flying!',
    });
    expect(full).not.toHaveProperty('recipientName');
    expect(full).not.toHaveProperty('recipientEmail');

    const minimal = buildGiftCardConvertPayload({ friendName: '   ', friendEmail: '', personalMessage: '  ' });
    expect(minimal.amountIls).toBe(FRIEND_GIFTCARD_CONVERSION_ILS);
    expect(minimal.idempotencyKey.length).toBeGreaterThanOrEqual(8);
    for (const k of ['friendName', 'friendEmail', 'personalMessage']) expect(minimal).not.toHaveProperty(k);
  });

  it('parses giftCardId/id fallback, recipient fallback, obfuscated codes, and rejects missing id', () => {
    expect(
      parseGiftCardConvertResult(
        { giftCardId: 'wix-gc-987', code: 'SIMDREAM-GC-4321', codeSuffix: '4321', amountIls: 200, pointsSpent: 2200, emailSent: true, remainingBalanceIls: 450, nextEligibleAt: '2026-12-01T00:00:00.000Z' },
        { friendName: 'Dana Levi', friendEmail: 'dana@example.com' }
      )
    ).toEqual({
      remainingBalanceIls: 450,
      result: { id: 'wix-gc-987', code: 'SIMDREAM-GC-4321', codeSuffix: '4321', amountIls: 200, recipientEmail: 'dana@example.com', recipientName: 'Dana Levi', emailSent: true, nextEligibleAt: '2026-12-01T00:00:00.000Z' },
    });

    const fallbackId = parseGiftCardConvertResult({ id: 'legacy-gc-111', code: 'GC-9999', remainingBalanceIls: 0 });
    expect(fallbackId?.result).toMatchObject({ id: 'legacy-gc-111', codeSuffix: '9999' });
    expect(fallbackId?.result.codeObfuscated).toBeUndefined();
    expect(parseGiftCardConvertResult({ giftCardId: 'wix-gc-masked', code: '************4444', codeSuffix: '4444', remainingBalanceIls: 300 })?.result).toMatchObject({ codeObfuscated: true, codeSuffix: '4444' });
    expect(parseGiftCardConvertResult({ code: 'GC-9999' })).toBeNull();
  });
});

describe('Audit #14 & #4: ledger tag stripping and wixPaidAddonIds filtering', () => {
  it.each([
    ['Flight Booking Completed [order:ord-123] [hold-settled:abc123]', 'Flight Booking Completed'],
    ['Checkout Hold [hold:h12345] [hold-release:r67890]', 'Checkout Hold'],
    ['Friend Gift Card ₪200 [gc-conv:abcdef123456]', 'Friend Gift Card ₪200'],
    ['Flight Voucher ₪100 [conv:998877665544]', 'Flight Voucher ₪100'],
    ['Wingman Reward [wingman-gc:w1] [ref:CAPT123]', 'Wingman Reward'],
    ['Points Restored [restore:res-1] [revoke:rev-2]', 'Points Restored'],
    ['Social Follow Bonus (YouTube) [social-follow:youtube]', 'Social Follow Bonus (YouTube)'],
    ['  [ORDER:UPPER-9] Bonus Flight Points  ', 'Bonus Flight Points'],
  ])('strips internal tags from %j', (input, expected) => {
    expect(stripInternalLedgerTags(input)).toBe(expected);
  });

  it.each<[string, string, string[], boolean, string[], boolean, boolean]>([
    ['excludes bundled recreational mission module', 'pkg-captain-60', ['addon-cold-dark'], true, [], false, false],
    ['retains standalone jumpseat alongside bundled mission module', 'pkg-captain-60', ['addon-xwind-ifr', EXTRA_JUMPSEAT_ADDON_ID], true, [EXTRA_JUMPSEAT_ADDON_ID], false, true],
    ['keeps unbundled mission modules eligible for PRO sessions', 'pkg-pro-60', ['addon-cold-dark'], false, ['addon-cold-dark'], true, false],
  ])('wixPaidAddonIds: %s', (_name, pkgId, selected, promoActive, expectedPaid, expectedOffpeakModule, expectedJumpseat) => {
    const pkg = SIMULATOR_PACKAGES.find((p) => p.id === pkgId)!;
    const promo = resolveMissionUpgradePromo({ pkg, selectedAddonIds: selected, availableAddons: FLIGHT_ADDONS });
    expect(promo.isPromoActive).toBe(promoActive);
    const wixPaidAddonIds = resolveWixPaidAddonIds(selected, promo);
    expect(wixPaidAddonIds).toEqual(expectedPaid);
    expect(isUpgradeEligibleForSelection({ upgradeId: 'offpeak_module', packageId: promo.effectivePackageId, isOffPeak: true, selectedAddonIds: wixPaidAddonIds })).toBe(expectedOffpeakModule);
    expect(isUpgradeEligibleForSelection({ upgradeId: 'extra_jumpseat', packageId: promo.effectivePackageId, isOffPeak: true, selectedAddonIds: wixPaidAddonIds })).toBe(expectedJumpseat);
  });
});

describe('Audit #12, #18 & Part 2: points-unit, date formatter, and guest loyalty benefits', () => {
  it('ships complete, script-pure 7-locale copy for converter labels, guest benefits, and date formatting', () => {
    expect(Object.keys(CONVERTER_SHORT_LABELS).sort()).toEqual([...ALL_LANGUAGES].sort());
    expect(Object.keys(GUEST_BENEFITS_COPY).sort()).toEqual([...ALL_LANGUAGES].sort());

    for (const lang of ALL_LANGUAGES) {
      const labels = getConverterShortLabels(lang);
      expect(getPtsUnit(lang)).toBe(labels.ptsUnit);
      expect(labels.ptsUnit.trim().length).toBeGreaterThan(0);
      for (const [val, token] of [
        [labels.checkoutValueHint, '{ils}'],
        [labels.flightVoucherCta, '{pts}'],
        [labels.flightVoucherCta, '{ils}'],
        [labels.planVoucherCta, '{pts}'],
        [labels.planVoucherCta, '{ils}'],
        [labels.friendGiftCardCta, '{pts}'],
      ] as const) {
        expect(val).toContain(token);
      }

      const formatted = formatCrewDate('2026-11-15T12:00:00.000Z', lang);
      expect(formatted.length).toBeGreaterThan(4);
      expect(formatted).toContain('2026');
      if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(formatted)).toBe(false);

      const copy = GUEST_BENEFITS_COPY[lang];
      expect(copy.body).toContain('{kinds}');
      const strings = [
        copy.badge, copy.title, copy.body, copy.kinds.points, copy.kinds.vouchers,
        copy.kinds.rank_perks, copy.signInCta, copy.signingInLabel, copy.existingCustomerSignInCta,
      ];
      for (const v of strings) {
        expect(v.trim().length, `${lang} empty`).toBeGreaterThan(0);
        if (lang !== 'he') expect(HEBREW.test(v), `${lang} Hebrew leak`).toBe(false);
        if (lang !== 'ar') expect(ARABIC.test(v), `${lang} Arabic leak`).toBe(false);
        if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(v), `ar Eastern digits`).toBe(false);
        if (lang === 'he') expect([...v.matchAll(UNHYPHENATED_HEBREW_PREFIX_RE)], `he unhyphenated prefix: ${v}`).toEqual([]);
      }
      const all = formatGuestBenefitKindsList(['rank_perks', 'points', 'vouchers', 'points'], copy);
      expect(all).toContain(copy.kinds.points);
      expect(all).toContain(copy.kinds.vouchers);
      expect(all).toContain(copy.kinds.rank_perks);
      expect(formatGuestBenefitKindsList(['points'], copy)).toBe(copy.kinds.points);
      expect(formatGuestBenefitKindsList([], copy)).toBe('');
    }
    expect(formatCrewDate('', 'en')).toBe('');
    expect(formatCrewDate(null, 'he')).toBe('');
    expect(formatCrewDate('not-a-date-string', 'en')).toBe('not-a-date');
  });

  it.each([
    ['', '', null],
    ['not-an-email', '050-123', null],
    ['  Pilot@Example.COM ', '123', { key: 'pilot@example.com|', body: { email: 'pilot@example.com' } }],
    ['bad', '+972-50-123-4567', { key: '|972501234567', body: { phone: '+972-50-123-4567' } }],
    ['Pilot@Example.COM', '050-123-4567', { key: 'pilot@example.com|0501234567', body: { email: 'pilot@example.com', phone: '050-123-4567' } }],
  ])('buildGuestBenefitsLookup(%j, %j)', (email, phone, expected) => {
    expect(buildGuestBenefitsLookup(email, phone)).toEqual(expected);
  });
});

describe('Round-15 Audit fixes (#1, #11, #14, #15, #17)', () => {
  it('#1: parses string couponRank from /api/loyalty/account snapshot and prefers it over rank.id', () => {
    const parsed = parsePanelLoyaltyAccountResponse(makeAccountSnapshot({ couponRank: 'first_officer' }));
    expect(parsed?.couponRank).toBe('first_officer');
    expect(resolveConverterRankId(parsed!)).toBe('first_officer');

    const fallback = parsePanelLoyaltyAccountResponse(makeAccountSnapshot({ couponRank: 'not-a-valid-rank' }));
    expect(fallback?.couponRank).toBeUndefined();
    expect(resolveConverterRankId(fallback!)).toBe('captain');
  });

  it('#14: formats bare YYYY-MM-DD in UTC (no backward shift) and full ISO timestamps in Asia/Jerusalem', () => {
    const bare = formatCrewDate('2026-12-01', 'en');
    expect(bare).toMatch(/2026/);
    expect(bare).toMatch(/\b1\b/);
    expect(bare).toMatch(/Dec/i);
    expect(bare).not.toMatch(/Nov/i);

    const lateUtc = formatCrewDate('2026-12-01T22:30:00Z', 'en');
    expect(lateUtc).toMatch(/2026/);
    expect(lateUtc).toMatch(/\b2\b/);
    expect(lateUtc).toMatch(/Dec/i);
  });

  it('#15 & #17: maps 409 duplicate-request vs insufficient balance and preserves pending idempotencyKey across retries', () => {
    const dashCopy = CREW_CLUB_MEMBER_COPY.en.dashboard;
    const gcCopy = { insufficientBalanceError: dashCopy.insufficientBalanceError, giftCardError: 'Gift card conversion failed' };
    for (const [body, expectedCoupon, expectedGc] of [
      [{ code: 'duplicate-request' }, dashCopy.convertError, 'Gift card conversion failed'],
      [{ code: 'insufficient-balance' }, dashCopy.insufficientBalanceError, dashCopy.insufficientBalanceError],
      [null, dashCopy.insufficientBalanceError, dashCopy.insufficientBalanceError],
    ] as const) {
      expect(resolveCoupon409Error(body, dashCopy)).toBe(expectedCoupon);
      expect(resolveGiftCard409Error(body, gcCopy)).toEqual({ message: expectedGc });
    }

    let seq = 0;
    const makeKey = () => `idem-test-key-${++seq}`;
    const first = acquirePendingIdempotencyKey(null, 'flight:100', makeKey);
    expect(first).toEqual({ actionKey: 'flight:100', idempotencyKey: 'idem-test-key-1' });
    expect(acquirePendingIdempotencyKey(first, 'flight:100', makeKey).idempotencyKey).toBe('idem-test-key-1');
    expect(acquirePendingIdempotencyKey(first, 'plan:400', makeKey)).toEqual({ actionKey: 'plan:400', idempotencyKey: 'idem-test-key-2' });
    for (const [status, expected] of [[null, false], [503, false], [500, false], [200, true], [409, true], [400, true]] as const) {
      expect(shouldClearPendingIdempotencyKey(status)).toBe(expected);
    }
  });

  it('#11: resolves crew-club-member and crew-club-phase2 namespaces per locale with full key parity', () => {
    const memberKeys = Object.keys(CREW_CLUB_MEMBER_COPY.en).sort();
    const phase2Keys = Object.keys(CREW_CLUB_PHASE2_COPY.en).sort();
    for (const lang of ALL_LANGUAGES) {
      const m = resolveNamespaceCopy('crew-club-member', lang);
      const p = resolveNamespaceCopy('crew-club-phase2', lang);
      expect(Object.keys(m).sort()).toEqual(memberKeys);
      expect(Object.keys(p).sort()).toEqual(phase2Keys);
      if (lang === 'en') {
        expect(m).toEqual(CREW_CLUB_MEMBER_COPY.en);
        expect(p).toEqual(CREW_CLUB_PHASE2_COPY.en);
      }
    }
  });
});

describe('Crew Club Dashboard UI fixes', () => {
  it.each([
    ['+1 Annual Off-Peak Upgrade (+54%)', '<span><bdi dir="ltr">+1</bdi> Annual Off-Peak Upgrade (<bdi dir="ltr">+54%</bdi>)</span>'],
    ['+1 ترقية سنوية', '<span><bdi dir="ltr">+1</bdi> ترقية سنوية</span>'],
    ['מועדון SimDream Crew Club', '<span>מועדון <bdi dir="ltr">SimDream Crew Club</bdi></span>'],
    ['عضوية SimDream Crew Club', '<span>عضوية <bdi dir="ltr">SimDream Crew Club</bdi></span>'],
    ['SimDream Crew Club', '<span><bdi dir="ltr">SimDream Crew Club</bdi></span>'],
    ['עקבו ב-YouTube', '<span>עקבו ב-<bdi dir="ltr">YouTube</bdi></span>'],
    ['שווי מיידי בהזמנה (10:1)', '<span>שווי מיידי בהזמנה (<bdi dir="ltr">10:1</bdi>)</span>'],
  ])('(a) BidiText isolates %j', (text, expected) => {
    expect(renderStatic(BidiText, { text })).toBe(expected);
  });

  it('(b–c) MemberRankPerksBar preserves whitespace and WingmanInviteComposer builds raw-@ mailto', () => {
    const perksHtml = renderStatic(MemberRankPerksBar, { rank: CAPTAIN_RANK, language: 'en' });
    expect(perksHtml).toContain('<span><bdi dir="ltr">+1</bdi> Annual Off-Peak Upgrade (<bdi dir="ltr">60m→90m</bdi>)</span>');
    const plain = perksHtml.replace(/<[^>]+>/g, '');
    expect(plain).toContain('+1 Annual Off-Peak Upgrade');
    expect(plain).not.toContain('+1Annual');

    const href = buildWingmanMailtoHref('pilot@example.com', 'Fly 737 MAX', 'Join at https://simdream.co.il');
    expect(href).toMatch(/^mailto:pilot@example\.com\?subject=/);
    expect(href).not.toContain('%40');
    expect(buildWingmanMailtoHref('not-an-email', 'Fly 737 MAX', 'Body')).toMatch(/^mailto:\?subject=/);

    const composerHtml = renderStatic(WingmanInviteComposer, { language: 'en', shareUrl: 'https://simdream.co.il/crew-club?ref=CAPT123', friendDiscountIls: 50 });
    expect(composerHtml).toContain('data-wingman-send-email');
    expect(composerHtml).toContain('mailto:?subject=');
  });

  it.each([
    ['null status', null, 'data-wingman-unavailable', 'data-wingman-locked', true],
    ['unlocked without code', makeWingmanStatus({ unlocked: true, referralCode: null }), 'data-wingman-unavailable', 'data-wingman-locked', false],
    ['locked', makeWingmanStatus({ unlocked: false, referralCode: null }), 'data-wingman-locked', 'data-wingman-unavailable', false],
  ] as const)('(d) MemberWingmanReferralCard (%s)', (_label, prefetchedStatus, presentAttr, absentAttr, checkNotice) => {
    const html = renderStatic(MemberWingmanReferralCard, { language: 'en', prefetchedStatus });
    expect(html).toContain('data-wingman-referral-card');
    expect(html).toContain(presentAttr);
    expect(html).not.toContain(absentAttr);
    if (checkNotice) expect(html.replace(/<[^>]+>/g, '')).toContain(DASHBOARD_VOUCHERS_COPY.en.referralUnavailableNotice);
  });

  it('(e) MemberVouchersTracker sorts active-first/newest-first, handles scope other, aria-labels, sender Bidi, and collapses >5 cards', () => {
    const vCopy = DASHBOARD_VOUCHERS_COPY.he;
    const gc = (id: string, codeSuffix: string, balanceIls: number, createdAt: string, senderEmail?: string) => ({
      id, codeSuffix, initialValueIls: balanceIls || 200, balanceIls, disabled: false,
      recipientEmail: 'pilot@example.com', ...(senderEmail ? { senderEmail } : {}), createdAt,
    });
    const html = renderStatic(MemberVouchersTracker, {
      language: 'he', memberEmail: 'pilot@example.com',
      vouchers: [{ id: 'v1', code: 'FLT-100', amountIls: 100, scope: 'flight', status: 'ACTIVE' }, { id: 'v2', code: 'MISC-0', amountIls: 0, scope: 'other', status: 'ACTIVE' }],
      giftCards: [gc('gc-used', '1111', 0, '2026-12-09T10:00:00.000Z'), gc('gc-active-old', '2222', 200, '2026-12-01T10:00:00.000Z', 'wingman@example.com'), gc('gc-active-new', '3333', 100, '2026-12-08T10:00:00.000Z')],
    });

    const [idx3333, idx2222, idx1111] = ['****-3333', '****-2222', '****-1111'].map((c) => html.indexOf(c));
    expect(idx3333).toBeGreaterThan(-1);
    expect(idx3333).toBeLessThan(idx2222);
    expect(idx2222).toBeLessThan(idx1111);

    const vouchersHtml = html.split('data-crew-club-giftcards-list')[0] ?? '';
    expect(vouchersHtml).toContain(vCopy.otherVoucherLabel);
    expect(vouchersHtml).not.toContain('₪0');
    expect(vouchersHtml).not.toContain('voucher=MISC-0');
    expect(html.slice(idx1111)).not.toContain(vCopy.receivedForYouLabel);
    for (const cta of [vCopy.redeemVoucherCta, vCopy.copyCodeCta, vCopy.shareEmailCta]) {
      expect(html).toContain(`aria-label="${cta} (FLT-100)"`);
    }
    expect(html).toContain(`aria-label="${vCopy.shareWhatsappCta} (FLT-100, ${OPENS_IN_NEW_TAB_LABELS.he})"`);
    expect(html).toContain('<bdi dir="ltr" class="text-slate-300">wingman@example.com</bdi>');
    expect(html).toContain(`aria-label="${vCopy.redeemVoucherCta} (****-3333)"`);
    expect(html).not.toContain(`aria-label="${vCopy.redeemVoucherCta} (****-1111)"`);

    const manyHtml = renderStatic(MemberVouchersTracker, {
      language: 'en', vouchers: [],
      giftCards: Array.from({ length: 7 }, (_, i) => gc(`gc-many-${i}`, String(4000 + i), 200, `2026-12-0${i + 1}T10:00:00.000Z`)),
    });
    expect(manyHtml.match(/data-crew-club-giftcard-row/g)).toHaveLength(5);
    expect(manyHtml).toContain('data-crew-club-giftcards-toggle');
    expect(manyHtml).toContain('Show all (7)');
    expect(manyHtml).not.toContain('data-crew-club-past-section');

    const pastHtml = renderStatic(MemberVouchersTracker, {
      language: 'he',
      vouchers: [
        { id: 'v-act', code: 'ACT-1', amountIls: 100, scope: 'flight', status: 'ACTIVE' },
        { id: 'v-used', code: 'USED-1', amountIls: 100, scope: 'flight', status: 'APPLIED' },
      ],
      giftCards: [gc('gc-past', '9999', 0, '2026-12-01T10:00:00.000Z')],
    });
    expect(pastHtml).toContain('data-crew-club-past-section');
    expect(pastHtml).toContain('data-crew-club-past-toggle');
    expect(pastHtml).toContain('מומשו ובארכיון (<bdi dir="ltr">2</bdi>)');
    expect(pastHtml.indexOf('ACT-1')).toBeLessThan(pastHtml.indexOf('data-crew-club-past-section'));
    expect(pastHtml.indexOf('USED-1')).toBeGreaterThan(pastHtml.indexOf('data-crew-club-past-section'));
    expect(pastHtml.indexOf('****-9999')).toBeGreaterThan(pastHtml.indexOf('data-crew-club-past-section'));
  });

  it('(e2–g) parser optimistic ledger rows, MemberLedgerList collapse (>8), and MemberVoucherConverter deficit/tier hints', () => {
    const parsed = parseLoyaltyAccountResponse(makeAccountSnapshot({
      balanceIls: 2500, totalEarnedIls: 2500, qualifyingFlights24m: 3, qualifyingSpendIls24m: 3500,
      withinCurrencyWindow: false, currencyWindowEndsAt: null,
      vouchers: [{ id: 'v-other', code: 'CUSTOM-1', scope: 'other', status: 'ACTIVE' }],
    }));
    expect(parsed?.vouchers).toEqual([{ id: 'v-other', code: 'CUSTOM-1', amountIls: 0, scope: 'other', status: 'ACTIVE' }]);

    const afterVoucher = applyLocalVoucherCreated(parsed!, { id: 'v-new', code: 'FLT-50', amountIls: 50, scope: 'flight' }, 600, { flightVoucherLabel: 'Flight Voucher', planVoucherLabel: 'Flight Track Voucher' });
    expect(afterVoucher.recentTransactions[0]).toMatchObject({ type: 'REDEEM', amountIls: 600 });

    const afterGc = applyLocalGiftCardCreated(afterVoucher, { id: 'gc-1', codeSuffix: '9999', amountIls: 200, recipientEmail: 'friend@example.com' }, { email: 'pilot@example.com', fullName: 'Pilot' }, '₪200 Friend Gift Card');
    expect(afterGc.recentTransactions[0]).toMatchObject({ type: 'REDEEM', amountIls: 2200 });
    expect(isValidEmail('friend@example.com')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);

    const ledgerHtml = renderStatic(MemberLedgerList, {
      language: 'en',
      transactions: Array.from({ length: 12 }, (_, i) => ({
        id: `tx-${i}`, type: 'EARN' as const, amountIls: 100, description: `Flight #${i + 1}`,
        createdAt: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`,
      })),
    });
    expect(ledgerHtml.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
    expect(ledgerHtml).toContain('data-crew-club-ledger-toggle');
    expect(ledgerHtml).toContain('Show all (12)');

    const vCopy = DASHBOARD_VOUCHERS_COPY.en;
    const convHtml = renderStatic(MemberVoucherConverter, {
      language: 'en', balanceIls: 400, rankId: 'first_officer', memberRankId: 'captain',
      copy: CREW_CLUB_MEMBER_COPY.en.dashboard, onBalanceUpdated: vi.fn(),
    });
    const plain = convHtml.replace(/<[^>]+>/g, '');
    for (const attr of ['data-voucher-tier-note', 'data-voucher-deficit', 'data-gift-card-deficit', 'data-direct-checkout-hint']) expect(convHtml).toContain(attr);
    for (const text of ['0 / 1,500 / 3,500 / 6,000', '+600 pts needed', '+2,300 pts needed', '+1,800 pts needed', vCopy.directCheckoutAvailableHint]) expect(plain).toContain(text);
    expect(convHtml).not.toContain('data-gift-card-cooldown');
  });

  it('(h) MemberVoucherConverter keeps the Friend Gift Card form mounted while submitting and blocks double-submit', async () => {
    const vCopy = DASHBOARD_VOUCHERS_COPY.en;
    let resolveAuthHeaders!: (headers: HeadersInit) => void;
    const getAuthHeaders = vi.fn(() => new Promise<HeadersInit>((r) => { resolveAuthHeaders = r; }));
    const fetchStub = stubFetchSequence([
      Response.json({ giftCard: { id: 'gc-1', code: 'GC-NEW', codeSuffix: '1234', amountIls: 200, emailSent: true }, remainingBalanceIls: 300 }),
    ]);

    await withMockedReact(async ({ harness: h }) => {
      const { MemberVoucherConverter: FreshConverter } = await import('@/components/crew-club/MemberVoucherConverter');
      const renderTree = () => {
        h.beginRender();
        return FreshConverter({
          language: 'en', balanceIls: 2500, rankId: 'captain', copy: CREW_CLUB_MEMBER_COPY.en.dashboard,
          vouchersCopy: vCopy, getAuthHeaders, onBalanceUpdated: vi.fn(),
        });
      };

      const toggleBtn = findEl(renderTree(), (el) => el.props?.['aria-expanded'] === false);
      expect(toggleBtn).not.toBeNull();
      (toggleBtn!.props!.onClick as () => void)();

      const formEl = findEl(renderTree(), (el) => el.props?.['data-gift-card-form'] === true);
      expect(formEl).not.toBeNull();
      const onSubmit = formEl!.props!.onSubmit as (e: { preventDefault: () => void }) => void;
      onSubmit({ preventDefault: vi.fn() });
      onSubmit({ preventDefault: vi.fn() });
      expect(getAuthHeaders).toHaveBeenCalledTimes(1);

      const submittingForm = findEl(renderTree(), (el) => el.props?.['data-gift-card-form'] === true);
      expect(submittingForm).not.toBeNull();
      const submitBtn = findEl(submittingForm, (el) => el.props?.type === 'submit');
      expect(submitBtn?.props?.disabled).toBe(true);
      expect(JSON.stringify(submitBtn)).toContain(vCopy.sendingLabel);

      resolveAuthHeaders({ Authorization: 'Bearer tok' });
      await new Promise((r) => setTimeout(r, 0));
      expect(fetchStub.spy).toHaveBeenCalledTimes(1);
    });
    vi.unstubAllGlobals();
  });

  it('(i) Crew Club Earn overhaul: calculator math, 3-card bonus strip, social claim card, Cadet perks, and 7-locale truth guards', () => {
    const opt = (id: (typeof EARN_CALCULATOR_OPTIONS)[number]['id']) =>
      EARN_CALCULATOR_OPTIONS.find((item) => item.id === id)!;

    expect(computeEarnCalculatorResult(opt('ultimate90'), false)).toEqual({
      points: 890, checkoutIls: 89, stretchIls: 90, stretchKind: 'perk',
    });
    expect(computeEarnCalculatorResult(opt('ultimate90'), true)).toEqual({
      points: 1780, checkoutIls: 178, stretchIls: 200, stretchKind: 'track',
    });
    expect(computeEarnCalculatorResult(opt('daytime45'), true)).toEqual({
      points: 0, checkoutIls: 0, stretchIls: 0, stretchKind: 'none',
    });
    expect(computeEarnCalculatorResult(opt('track5x60'), true)).toEqual({
      points: 2750, checkoutIls: 275, stretchIls: 400, stretchKind: 'track',
    });
    expect(computeEarnCalculatorResult(opt('track10x90'), true)).toEqual({
      points: 5950, checkoutIls: 595, stretchIls: 800, stretchKind: 'track',
    });

    const calcHtml = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'en',
        children: React.createElement(CrewClubEarnCalculator as React.FC<{ guideCopy?: typeof POINTS_GUIDE_COPY.en }>, {
          guideCopy: POINTS_GUIDE_COPY.en,
        }),
      })
    );
    expect(calcHtml).toContain('data-crew-earn-calculator');
    expect(calcHtml).toContain('data-crew-calc-2x-toggle');
    expect(calcHtml.replace(/<[^>]+>/g, '')).toContain('690 pts');

    const guideHtml = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'en',
        children: React.createElement(CrewClubPointsGuideSection as React.FC<{ guideCopy?: typeof POINTS_GUIDE_COPY.en }>, {
          guideCopy: POINTS_GUIDE_COPY.en,
        }),
      })
    );
    expect(guideHtml.match(/data-crew-trigger=/g)).toHaveLength(3);
    expect(guideHtml).toContain('/dashboard');

    // Cadet rank has no welcome jumpseat perk bar anymore
    const cadetRank = CREW_RANKS.find((r) => r.id === 'cadet')!;
    expect(renderStatic(MemberRankPerksBar, { rank: cadetRank, language: 'en' })).toBe('');

    // Social claim parser + card active & complete states
    const txs = [
      { id: 't1', type: 'EARN' as const, amountIls: 50, description: 'Social Follow Bonus (Instagram) [social-follow:instagram]', createdAt: '2026-12-01' },
    ];
    expect(extractClaimedSocialChannels(txs)).toEqual(['instagram']);
    const activeSocialHtml = renderStatic(MemberSocialFollowCard, {
      language: 'en', transactions: txs, getAuthHeaders: async () => ({}), onSocialClaimed: vi.fn(),
    });
    expect(activeSocialHtml).toContain('data-crew-social-claim-card="active"');
    expect(activeSocialHtml).toContain('data-crew-social-channel="instagram" data-crew-social-status="claimed"');
    expect(activeSocialHtml).toContain('data-crew-social-channel="youtube" data-crew-social-status="available"');

    const allTxs = [
      ...txs,
      { id: 't2', type: 'EARN' as const, amountIls: 50, description: 'Social Follow Bonus (Facebook) [social-follow:facebook]', createdAt: '2026-12-01' },
      { id: 't3', type: 'EARN' as const, amountIls: 50, description: 'Social Follow Bonus (YouTube) [social-follow:youtube]', createdAt: '2026-12-01' },
    ];
    const doneSocialHtml = renderStatic(MemberSocialFollowCard, {
      language: 'en', transactions: allTxs, getAuthHeaders: async () => ({}), onSocialClaimed: vi.fn(),
    });
    expect(doneSocialHtml).toContain('data-crew-social-claim-card="complete"');

    const parsed = parseLoyaltyAccountResponse(makeAccountSnapshot({ balanceIls: 100 }))!;
    const afterSocial = applyLocalSocialClaim(parsed, 'youtube', 150, 50);
    expect(afterSocial.balanceIls).toBe(150);
    expect(extractClaimedSocialChannels(afterSocial.recentTransactions)).toEqual(['youtube']);

    // 7-locale truth guards: zero TikTok, zero 1,700, Chapter 24 across all 7 locales
    for (const lang of ALL_LANGUAGES) {
      const clubJson = JSON.stringify(CREW_CLUB_COPY[lang]);
      const guideJson = JSON.stringify(POINTS_GUIDE_COPY[lang]);
      expect(clubJson, `${lang} crew-club TikTok`).not.toMatch(/tiktok/i);
      expect(guideJson, `${lang} points-guide TikTok`).not.toMatch(/tiktok/i);
      expect(clubJson, `${lang} crew-club stale 1,700`).not.toMatch(/1[,\s\u00a0]700/);
      expect(CREW_CLUB_COPY[lang].finePrintItems.at(-1), `${lang} Chapter 24`).toContain('24');
    }
  });
});
