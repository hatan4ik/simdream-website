import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateSlotStep } from '@/components/booking/DateSlotStep';
import { SUGGESTED_SLOT_COPY } from '@/components/booking/suggested-slot-copy';
import { VoucherRedeem } from '@/components/booking/VoucherRedeem';
import { WhatsAppAction } from '@/components/layout/WhatsAppAction';
import { BookingCalendarPicker } from '@/components/scheduler/BookingCalendarPicker';
import { BookingPeriodPager } from '@/components/scheduler/BookingPeriodPager';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import { OPEN_VOUCHER_BALANCE_EVENT, VoucherBalanceCheckDrawer } from '@/components/vouchers/VoucherBalanceCheckDrawer';
import { VOUCHER_BALANCE_JUMP_COPY } from '@/components/vouchers/voucher-balance-jump-copy';
import {
  VOUCHER_FIELD_ERRORS_COPY,
  validateVoucherSenderEmail,
  validateVoucherSenderName,
  validateVoucherSenderPhone,
} from '@/components/vouchers/voucher-field-errors-copy';
import { VoucherFormatSwitcher } from '@/components/vouchers/VoucherFormatSwitcher';
import { VoucherSenderFields } from '@/components/vouchers/VoucherSenderFields';
import { VoucherValueStep } from '@/components/vouchers/VoucherValueStep';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations, type Language } from '@/lib/i18n/translations';
import type { FlightSlot } from '@/types';
import { ALL_LANGUAGES, findCopyHygieneViolations } from './_support/i18n-helpers';
import { getReactHookHarness } from './_support/react-hook-harness';
import { REPO_ROOT } from './_support/source';

vi.mock('react', async (importOriginal) => {
  const { wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  const actual = await importOriginal<typeof import('react')>();
  return wrapReactWithHookHarness(actual);
});

const renderEn = (node: React.ReactNode) =>
  renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: 'en', children: node }));

const CAPTAIN_60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;

const SAMPLE_SLOT: FlightSlot = {
  id: 'slot-0900',
  date: '2026-12-23',
  startTime: '09:00',
  endTime: '10:00',
  reservedEndTime: '10:15',
  durationMinutes: 60,
  totalReservedMinutes: 75,
  available: true,
  blockPeriod: 'morning',
  blockLabel: 'Morning',
  isPrimeTime: false,
  dynamicPriceIls: 650,
  basePriceIls: 650,
  yieldPerMinIls: 10.8,
  maxAvailableMinutes: 120,
};

const hookHarness = getReactHookHarness();

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function assertClean7LocaleRecord(record: Readonly<Record<Language, string[]>>) {
  for (const lang of ALL_LANGUAGES) {
    const texts = record[lang];
    expect(texts.length).toBeGreaterThan(0);
    for (const value of texts) {
      expect(value.trim().length).toBeGreaterThan(0);
      expect(findCopyHygieneViolations(lang, value, { easternDigits: false }), lang).toEqual([]);
    }
  }
}

describe('Wave 2 — NEW-02: /book month view reflow & pager wrapping', () => {
  const baseCalendarProps = {
    calendarMode: 'month' as const,
    onCalendarModeChange: vi.fn(),
    selectedDate: '2026-12-23',
    calendarTodayYmd: '2026-12-22',
    viewMonthDate: new Date(2026, 11, 1),
    onBrowseMonth: vi.fn(),
    weekDays: Array.from({ length: 7 }, (_, i) => ({
      dateStr: `2026-12-${22 + i}`,
      dayNumber: 22 + i,
      weekdayLabel: 'Tue',
      monthShortLabel: 'Dec',
      dayLabel: `Dec ${22 + i}, 2026`,
    })),
    maxDate: '2027-12-22',
    weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    monthGridDays: Array.from({ length: 7 }, (_, i) => ({
      dateStr: `2026-12-${20 + i}`,
      dayNumber: 20 + i,
      weekdayLabel: 'Sun',
      monthShortLabel: 'Dec',
      dayLabel: `Dec ${20 + i}, 2026`,
      isCurrentMonth: true,
      isPast: false,
      isBeyondHorizon: false,
    })),
    onSelectDate: vi.fn(),
    language: 'en' as const,
    isRTL: false,
    viewWeekLabel: 'Week',
    viewMonthLabel: 'Month',
    previousMonthLabel: 'Previous month',
    nextMonthLabel: 'Next month',
    mobileStatusCountLabel: '12 times available',
    mobileJumpLabel: 'Select time ↓',
    onJumpToSlots: vi.fn(),
  };

  it('uses fluid 7-column month cells without hardcoded 384px/48px overflow widths or stray bullet separator', () => {
    for (const variant of ['wizard', 'storefront'] as const) {
      const html = renderEn(
        React.createElement(BookingCalendarPicker, {
          ...baseCalendarProps,
          variant,
          title: 'Select Date',
        })
      );
      expect(html).not.toContain('min-w-[384px]');
      expect(html).not.toMatch(/(?<!sm:)min-w-\[48px\]/);
      expect(html).toContain('grid-cols-7 gap-1 sm:gap-1.5');
      expect(html).toContain('w-full min-w-0 aspect-square min-h-[36px]');
      expect(html).toContain('12 times available');
      expect(html).not.toContain('•</span> 12 times available');
    }
  });

  it('lets BookingPeriodPager center labels wrap cleanly inside narrow 320px viewports', () => {
    const html = renderEn(
      React.createElement(BookingPeriodPager, {
        mode: 'month',
        viewMonthDate: new Date(2026, 11, 1),
        selectedDate: '2026-12-23',
        calendarTodayYmd: '2026-12-22',
        language: 'ru',
        isRTL: false,
        previousLabel: 'Prev',
        nextLabel: 'Next',
        onChangeMonth: vi.fn(),
        onToday: vi.fn(),
      })
    );
    expect(html).toContain('min-w-0 flex-1');
    expect(html).toContain('break-words');
  });
});

describe('Wave 2 — NEW-03 & B1: Sticky bar scroll offset, suggested slot badge & 1-tap change time', () => {
  it('includes --booking-sticky-bar-offset in globals.css scroll-padding-bottom', () => {
    const css = readFileSync(path.join(REPO_ROOT, 'app/globals.css'), 'utf8');
    expect(css).toContain('scroll-padding-bottom:');
    expect(css).toContain('var(--booking-sticky-bar-offset, 0px)');
  });

  it('keeps SUGGESTED_SLOT_COPY clean across all 7 locales', () => {
    assertClean7LocaleRecord(
      Object.fromEntries(
        ALL_LANGUAGES.map((lang) => [lang, [SUGGESTED_SLOT_COPY[lang].suggestedBadge, SUGGESTED_SLOT_COPY[lang].changeTime]])
      ) as Record<Language, string[]>
    );
  });

  it('renders #booking-departure-slots in KantorovichCalendarScheduler and badges auto-selected slot in DateSlotStep', () => {
    const schedulerHtml = renderEn(
      React.createElement(KantorovichCalendarScheduler, {
        selectedDate: '2026-12-23',
        calendarTodayYmd: '2026-12-22',
        onSelectDate: vi.fn(),
        selectedPackage: CAPTAIN_60,
        packages: [CAPTAIN_60],
        onSelectPackage: vi.fn(),
        slots: [SAMPLE_SLOT],
        selectedSlot: SAMPLE_SLOT,
        onSelectSlot: vi.fn(),
        loading: false,
      })
    );
    expect(schedulerHtml).toContain('id="booking-departure-slots"');

    const stepHtml = renderEn(
      React.createElement(DateSlotStep, {
        schedule: {
          browserIsraelToday: '2026-12-22',
          calendarTodayYmd: '2026-12-22',
          selectedDate: '2026-12-23',
          setSelectedDate: vi.fn(),
          selectedSlot: SAMPLE_SLOT,
          setSelectedSlot: vi.fn(),
          slotAdjustment: null,
          scheduleDurationMinutes: 60,
          isSwitchingGrid: false,
          missionCompatibleSlots: [SAMPLE_SLOT],
          durationAvailability: { 60: { availableCount: 1, minPriceIls: 650 } },
          wixBookingsAuthoritative: true,
          loadingSlots: false,
          slotsLoadFailed: false,
          reloadSlots: vi.fn(),
          slotsState: 'ready',
        },
        selectedPackage: CAPTAIN_60,
        packages: [CAPTAIN_60],
        onSelectPackage: vi.fn(),
        manifest: {
          cleanPackageTitle: "Captain's Command",
          baseDurationMinutes: 60,
          addonsDurationMinutes: 0,
          totalDurationMinutes: 60,
          startTime: '09:00',
          effectiveEndTime: '10:00',
          maxAvailableMinutes: 120,
          basePriceIls: 650,
          addonsPriceIls: 0,
          subtotalIls: 650,
          discountIls: 0,
          totalIls: 650,
          selectedAddonItems: [],
        },
        isNoiseFreeBooking: false,
        onContinue: vi.fn(),
      })
    );
    expect(stepHtml).toContain('data-booking-suggested-badge');
    expect(stepHtml).toContain('Suggested');
    expect(stepHtml).toContain('data-booking-change-time');
    expect(stepHtml).toContain('min-h-[32px]');
    expect(stepHtml).toContain('p-2.5');
  });

  it('cleans up --booking-sticky-bar-offset to 0px when sticky bar components unmount', () => {
    const hookSrc = readFileSync(path.join(REPO_ROOT, 'components/booking/hooks/use-sticky-bar-offset.ts'), 'utf8');
    expect(hookSrc).toContain("setProperty('--booking-sticky-bar-offset'");
    expect(hookSrc).toContain("setProperty('--booking-sticky-bar-offset', '0px')");
    expect(hookSrc).toContain('new ResizeObserver');
    const dateStepSrc = readFileSync(path.join(REPO_ROOT, 'components/booking/DateSlotStep.tsx'), 'utf8');
    expect(dateStepSrc).toContain('useStickyBarOffset');
    const storefrontSrc = readFileSync(path.join(REPO_ROOT, 'components/scheduler/AmazonFlightStorefront.tsx'), 'utf8');
    expect(storefrontSrc).toContain('useStickyBarOffset');
  });
});

describe('Wave 2 — NEW-06: Full-nav language switch (NEW-05 redirect intentionally omitted to preserve bare-route contract)', () => {

  it('LanguageSelector navigates via window.location.assign across locale prefixes so document.title updates cleanly', () => {
    const src = readFileSync(path.join(REPO_ROOT, 'components/layout/LanguageSelector.tsx'), 'utf8');
    expect(src).toContain('window.location.assign(nextHref)');
    expect(src).not.toContain('router.push(nextHref)');
  });
});

describe('Wave 2 — NEW-08: WCAG 2.5.8 target sizes, aria-hidden icons & sender inline errors', () => {
  it('expands VoucherRedeem remove button target size to >= 28px', () => {
    const html = renderEn(
      React.createElement(VoucherRedeem, {
        formId: 'test',
        canUseWixNativeCheckout: false,
        voucher: {
          canUseWixNativeCheckout: false,
          voucherCode: 'TEST',
          setVoucherCode: vi.fn(),
          voucherDiscount: 100,
          voucherError: '',
          setVoucherError: vi.fn(),
          voucherSuccess: '',
          mismatchPackageId: null,
          clearMismatch: vi.fn(),
          isGiftCertificateReady: false,
          applyGiftCertificateForCheckout: vi.fn(),
          preservedCouponCode: null,
          reapplyCouponForCheckout: vi.fn(),
          preserveCouponForRetry: vi.fn(),
          isVerifyingVoucher: false,
          wixCheckoutCodeKind: 'coupon',
          birthdayCouponBlocked: false,
          selectCodeKind: vi.fn(),
          verifyVoucher: vi.fn(),
          removeVoucher: vi.fn(),
          isCouponApplied: false,
          appliedCouponCode: undefined,
          appliedCouponDiscountIls: 0,
          appliedCouponPercentageOff: undefined,
          isNativeGiftCardApplied: false,
          appliedGiftCardCode: undefined,
          appliedGiftCardCreditIls: 0,
          canAddAnotherCode: false,
          appliedCodeDisplay: 'TEST',
          appliedCodeLabel: 'Voucher',
        },
      })
    );
    expect(html).toContain('min-h-7');
  });

  it('marks all decorative SVGs inside VoucherFormatSwitcher with aria-hidden="true"', () => {
    const html = renderEn(
      React.createElement(VoucherFormatSwitcher, {
        giftMode: 'certificate',
        onSelectCertificate: vi.fn(),
        onSelectCard: vi.fn(),
      })
    );
    const svgs = html.match(/<svg\b[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThanOrEqual(10);
    for (const svg of svgs) {
      expect(svg).toContain('aria-hidden="true"');
    }
  });

  it('validates sender fields and keeps VOUCHER_FIELD_ERRORS_COPY clean across all 7 locales', () => {
    expect(validateVoucherSenderName('')).toBe(false);
    expect(validateVoucherSenderName('   ')).toBe(false);
    expect(validateVoucherSenderName('Noa Cohen')).toBe(true);
    expect(validateVoucherSenderEmail('bad')).toBe(false);
    expect(validateVoucherSenderEmail('noa@example.com')).toBe(true);
    expect(validateVoucherSenderPhone('123')).toBe(false);
    expect(validateVoucherSenderPhone('050-123-4567')).toBe(true);
    assertClean7LocaleRecord(
      Object.fromEntries(
        ALL_LANGUAGES.map((lang) => [
          lang,
          [
            VOUCHER_FIELD_ERRORS_COPY[lang].senderNameRequired,
            VOUCHER_FIELD_ERRORS_COPY[lang].senderEmailInvalid,
            VOUCHER_FIELD_ERRORS_COPY[lang].senderPhoneInvalid,
          ],
        ])
      ) as Record<Language, string[]>
    );
    const senderHtml = renderEn(
      React.createElement(VoucherSenderFields, {
        senderName: '',
        onSenderNameChange: vi.fn(),
        senderEmail: '',
        onSenderEmailChange: vi.fn(),
        senderPhone: '',
        onSenderPhoneChange: vi.fn(),
        onFieldBlur: vi.fn(),
      })
    );
    expect(senderHtml).toContain('voucher-sender-name');
    expect(senderHtml).toContain('voucher-sender-email');
    expect(senderHtml).toContain('voucher-sender-phone');
  });

  it('gives mobile (i) info and utility WhatsApp buttons 44x44 touch targets', () => {
    const valueHtml = renderEn(
      React.createElement(VoucherValueStep, {
        isCardMode: false,
        giftMode: 'certificate',
        selectedGiftCardAmount: 200,
        selectedCertificateAmount: 650,
        voucherTiers: [
          {
            amount: 650,
            label: "Captain's Command",
            description: '60m flight',
            durationMinutes: 60,
            popular: true,
            packageId: CAPTAIN_60.id,
            pkg: CAPTAIN_60,
          },
        ],
        onSelectCardPreset: vi.fn(),
        onSelectCertificateTier: vi.fn(),
        onOpenTierInfo: vi.fn(),
        whatIncludedLabel: "What's included",
      })
    );
    expect(valueHtml).toContain('size-11 sm:size-9');

    const waHtml = renderEn(React.createElement(WhatsAppAction, { placement: 'utility' }));
    expect(waHtml).toContain('min-h-11 min-w-11');
    expect(waHtml).toContain('pointer-coarse:min-h-11');
  });
});

describe('Wave 2 — G3: /gifts top-of-page balance check & redemption jump link', () => {
  it('keeps VOUCHER_BALANCE_JUMP_COPY clean across all 7 locales', () => {
    assertClean7LocaleRecord(
      Object.fromEntries(ALL_LANGUAGES.map((lang) => [lang, [VOUCHER_BALANCE_JUMP_COPY[lang]]])) as Record<Language, string[]>
    );
  });

  it('exposes #voucher-balance on the drawer and dispatches OPEN_VOUCHER_BALANCE_EVENT from GiftVouchersView', () => {
    const drawerHtml = renderEn(React.createElement(VoucherBalanceCheckDrawer));
    expect(drawerHtml).toContain('id="voucher-balance"');
    expect(drawerHtml).toContain('data-voucher-balance-drawer');
    expect(OPEN_VOUCHER_BALANCE_EVENT).toBe('simdream:open-voucher-balance');

    const viewSrc = readFileSync(path.join(REPO_ROOT, 'components/vouchers/GiftVouchersView.tsx'), 'utf8');
    expect(viewSrc).toContain('data-voucher-balance-jump');
    expect(viewSrc).toContain('OPEN_VOUCHER_BALANCE_EVENT');
  });
});
