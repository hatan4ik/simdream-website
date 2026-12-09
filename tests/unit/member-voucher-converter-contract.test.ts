import { describe, expect, it } from 'vitest';
import {
  buildGiftCardConvertPayload,
  parseGiftCardConvertResult,
} from '@/components/crew-club/MemberVoucherConverter';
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
import {
  EXTRA_JUMPSEAT_ADDON_ID,
  FRIEND_GIFTCARD_CONVERSION_ILS,
  isUpgradeEligibleForSelection,
} from '@/lib/loyalty/loyalty-rules';
import { CONVERTER_SHORT_LABELS, getConverterShortLabels, getPtsUnit } from '@/lib/loyalty/points-unit';
import { resolveMissionUpgradePromo } from '@/lib/scheduler/mission-upgrade-promo';
import type { Language } from '@/lib/i18n/translations';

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
