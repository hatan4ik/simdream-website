import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BirthdayField } from '@/components/booking/BirthdayField';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import { PilotManifestForm } from '@/components/booking/PilotManifestForm';
import { computePilotAgeYears, MINOR_GUIDANCE_COPY } from '@/components/booking/minor-guidance-copy';
import { useBookingBirthday } from '@/components/booking/hooks/use-booking-birthday';
import { useBookingSchedule } from '@/components/booking/hooks/use-booking-schedule';
import { ServerIsraelTodayProvider } from '@/components/booking/ServerIsraelToday';
import { DepartureSlotGrid } from '@/components/scheduler/DepartureSlotGrid';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import { VoucherDeliverySection } from '@/components/vouchers/VoucherDeliverySection';
import {
  VOUCHER_DELIVERY_COPY,
  validateVoucherRecipientEmail,
} from '@/components/vouchers/voucher-delivery-copy';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { hydrateBookingSchedulerCopy } from '@/lib/i18n/booking-scheduler-meta';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { CONSENT_COPY } from '@/lib/legal/consent-copy';
import { getPromo45IneligibleCopy } from '@/lib/scheduler/promo-45-copy';
import { stubFetchRoutes } from './_support/fetch-stub';
import { ALL_LANGUAGES, FORBIDDEN_SCRIPTS, getLocalizedPackages } from './_support/i18n-helpers';
import { getReactHookHarness, wrapReactWithHookHarness } from './_support/react-hook-harness';

vi.mock('react', async (importOriginal) => {
  const { wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  const actual = await importOriginal<typeof import('react')>();
  return wrapReactWithHookHarness(actual);
});

const renderEn = (node: React.ReactNode) =>
  renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: 'en', children: node }));

const CAPTAIN_60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
const PROMO_45 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45')!;
const FOF_90 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90')!;

const hookHarness = getReactHookHarness();

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Wave 1 — G1: Gift Direct vs Sender-Only Email Validation & Copy', () => {
  it('validates direct-blank, direct-malformed, direct-valid, and ignores email in sender-only mode', () => {
    expect(validateVoucherRecipientEmail('direct', '')).toBe('required');
    expect(validateVoucherRecipientEmail('direct', '   ')).toBe('required');
    expect(validateVoucherRecipientEmail('direct', 'not-an-email')).toBe('invalid');
    expect(validateVoucherRecipientEmail('direct', 'a@b')).toBe('invalid');
    expect(validateVoucherRecipientEmail('direct', 'aviad@example.com')).toBeNull();
    // Switching to sender-only after malformed input must never block checkout.
    expect(validateVoucherRecipientEmail('print', 'not-an-email')).toBeNull();
    expect(validateVoucherRecipientEmail('print', '')).toBeNull();
  });

  it('keeps VOUCHER_DELIVERY_COPY clean across all 7 locales', () => {
    for (const lang of ALL_LANGUAGES) {
      const c = VOUCHER_DELIVERY_COPY[lang];
      for (const value of Object.values(c)) {
        expect(value.trim().length, `${lang}: empty`).toBeGreaterThan(0);
        expect(value, `${lang}: wix leak`).not.toMatch(/\bwix\b/i);
        expect(value, `${lang}: Eastern Arabic-Indic digit`).not.toMatch(/[\u0660-\u0669]/);
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(value), `${lang}: ${name}`).toBe(false);
        }
      }
    }
  });

  it('renders required + aria-invalid + aria-describedby in direct mode and hides input with hint in sender-only mode', () => {
    const directHtml = renderEn(
      React.createElement(VoucherDeliverySection, {
        deliveryMethod: 'direct',
        onSelectDeliveryMethod: vi.fn(),
        recipientName: 'Aviad Stern',
        onRecipientNameChange: vi.fn(),
        recipientEmail: 'bad',
        onRecipientEmailChange: vi.fn(),
        recipientEmailError: 'invalid',
        onRecipientEmailBlur: vi.fn(),
        senderEmail: 'danielle@example.com',
        onFieldBlur: vi.fn(),
      })
    );
    expect(directHtml).toContain('id="voucher-recipient-email"');
    expect(directHtml).toContain('required=""');
    expect(directHtml).toContain('aria-invalid="true"');
    expect(directHtml).toContain('aria-describedby="voucher-recipient-email-hint voucher-recipient-email-error"');
    expect(directHtml).toContain(VOUCHER_DELIVERY_COPY.en.recipientEmailInvalidError);

    const printHtml = renderEn(
      React.createElement(VoucherDeliverySection, {
        deliveryMethod: 'print',
        onSelectDeliveryMethod: vi.fn(),
        recipientName: 'Aviad Stern',
        onRecipientNameChange: vi.fn(),
        recipientEmail: '',
        onRecipientEmailChange: vi.fn(),
        recipientEmailError: null,
        onRecipientEmailBlur: vi.fn(),
        senderEmail: 'danielle@example.com',
        onFieldBlur: vi.fn(),
      })
    );
    expect(printHtml).not.toContain('id="voucher-recipient-email"');
    expect(printHtml).toContain('data-testid="gift-sender-only-hint"');
    expect(printHtml).toContain('danielle@example.com');
  });
});

describe('Wave 1 — G2: Undated Gift Consent Copy', () => {
  it('renders gift consent pointing to /rules#vouchers and distinguishes undated vouchers from dated bookings', () => {
    const html = renderEn(
      React.createElement(ConsentBlock, {
        variant: 'gift',
        initialLanguage: 'en',
        initialCopy: CONSENT_COPY.en,
        consent: { id: 'gift-consent', checked: false, error: '', setRules: vi.fn(), validate: vi.fn(() => null) },
      })
    );
    expect(html).toContain('data-consent-block="gift"');
    expect(html).toContain('href="/rules#vouchers"');
    expect(html).toContain('not a dated flight booking');
    expect(html).toContain('Chapter 6');
    expect(html).toContain('Clause 4.2');
    expect(html).toContain('Clause 4.4');
    expect(html).toContain('at least 2 years');
    expect(html).toContain('at least 5 years');
  });
});

describe('Wave 1 — NEW-01: CBT Therapist Co-Lead Included in /api/slots Query', () => {
  it('sends addon-cbt-therapist in the /api/slots URL while still omitting non-duration recreational add-ons', () => {
    const fetchStub = stubFetchRoutes([], () =>
      Response.json({ slots: [], durationAvailability: {}, wixBookingsAuthoritative: true })
    );
    hookHarness.active = true;

    const run = (pkg: typeof FOF_90, addonIds: string[]) => {
      hookHarness.reset();
      hookHarness.active = true;
      hookHarness.beginRender();
      renderToStaticMarkup(
        React.createElement(ServerIsraelTodayProvider, {
          value: '2026-12-22',
          children: React.createElement(() => {
            useBookingSchedule({
              selectedPackage: pkg,
              requiredMissionMinutes: pkg.durationMinutes,
              selectedAddonIds: addonIds,
            });
            return null;
          }),
        })
      );
      hookHarness.flushChangedEffects();
    };

    run(FOF_90, ['addon-cbt-therapist']);
    expect(fetchStub.spy).toHaveBeenCalledTimes(1);
    const cbtUrl = String(fetchStub.spy.mock.calls[0]?.[0] ?? '');
    expect(cbtUrl).toContain('addonIds=addon-cbt-therapist');

    fetchStub.spy.mockClear();
    run(CAPTAIN_60, ['addon-extra-seat']);
    expect(fetchStub.spy).toHaveBeenCalledTimes(1);
    const extraSeatUrl = String(fetchStub.spy.mock.calls[0]?.[0] ?? '');
    expect(extraSeatUrl).not.toContain('addonIds=');
  });
});

describe('Wave 1 — B2: 45m Daytime Special Wed–Sat Empty State & Neutral Zero-Slot Copy', () => {
  it('renders ineligible Wed–Sat state with jump CTA and never claims slots are booked', () => {
    const enPackages = getLocalizedPackages('en');
    const promo = enPackages.find((p) => p.id === 'pkg-promo-45')!;
    const html = renderEn(
      React.createElement(KantorovichCalendarScheduler, {
        selectedDate: '2026-12-23', // Wednesday
        calendarTodayYmd: '2026-12-22',
        onSelectDate: vi.fn(),
        selectedPackage: promo,
        packages: enPackages,
        onSelectPackage: vi.fn(),
        slots: [],
        selectedSlot: null,
        onSelectSlot: vi.fn(),
        durationAvailability: {
          30: { availableCount: 4, minPriceIls: 450 },
          45: { availableCount: 0, minPriceIls: 0 },
          60: { availableCount: 3, minPriceIls: 690 },
        },
        loading: false,
      })
    );
    expect(html).toContain('data-promo-ineligible="true"');
    expect(html).toContain('data-testid="promo-jump-next-day"');
    expect(html).toContain(getPromo45IneligibleCopy('en').ineligibleBadge);
    expect(html).not.toContain('currently booked');
    expect(html).not.toContain('0 times today');

    const directGrid = renderEn(
      React.createElement(DepartureSlotGrid, {
        variant: 'storefront',
        loading: false,
        slotsLoadFailed: false,
        openSlotCount: 0,
        slotsByPeriod: { morning: [], afternoon: [], evening: [] },
        periodLabels: { morning: 'M', afternoon: 'A', evening: 'E' },
        selectedPackage: PROMO_45,
        selectedSlot: null,
        onSelectSlot: vi.fn(),
        recommendedLabel: 'Best',
        noSlotsTitle: 'No slots',
        noSlotsHint: 'All departure windows are currently booked',
        promoIneligible: {
          title: 'Daytime Special (45m) runs Sun–Tue, 10:00–18:00 only.',
          hint: 'Outside promo days.',
          jumpLabel: 'Jump to Sun',
          targetDate: '2026-12-27',
          beyondHorizon: false,
        },
        checkNextDayLabel: 'Next',
        nextDay: { date: '2026-12-24', beyondHorizon: false },
        onSelectDate: vi.fn(),
        zeroSlotAlternatives: [],
        formatAlternativeLabel: () => 'Alt',
        onSelectPackage: vi.fn(),
      })
    );
    expect(directGrid).toContain('data-promo-ineligible="true"');
    expect(directGrid).not.toContain('currently booked');
  });

  it('keeps promo-45 copy clean across all 7 locales and avoids "today" in zeroSlotsToday / noSlotsToday', () => {
    const enSched = hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', 'en'), 'en');
    const heSched = hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', 'he'), 'he');
    expect(enSched.step1.zeroSlotsToday).not.toMatch(/today/i);
    expect(enSched.calendar.noSlotsToday).not.toMatch(/today/i);
    expect(heSched.step1.zeroSlotsToday).not.toContain('היום');
    expect(heSched.calendar.noSlotsToday).not.toContain('היום');

    for (const lang of ALL_LANGUAGES) {
      const copy = getPromo45IneligibleCopy(lang);
      for (const s of [copy.ineligibleBadge, copy.ineligibleTitle, copy.ineligibleHint, copy.jumpToNextPromoDay('2026-12-27')]) {
        expect(s.trim().length, `${lang}: empty`).toBeGreaterThan(0);
        expect(s, `${lang}: wix leak`).not.toMatch(/\bwix\b/i);
        expect(s, `${lang}: Eastern Arabic-Indic digit`).not.toMatch(/[\u0660-\u0669]/);
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(s), `${lang}: ${name}`).toBe(false);
        }
      }
    }
  });
});

describe('Wave 1 — F1: Pre-Contact Parent / Age Guidance & Immediate DOB <10 Validation', () => {
  it('computes exact pilot age including Feb 29 and keeps MINOR_GUIDANCE_COPY clean across all 7 locales', () => {
    expect(computePilotAgeYears('2016-02-29', '2026-02-27')).toBe(9);
    expect(computePilotAgeYears('2016-02-29', '2026-02-28')).toBe(10);
    expect(computePilotAgeYears('2011-12-22', '2026-12-22')).toBe(15);
    expect(computePilotAgeYears('2010-12-22', '2026-12-22')).toBe(16);
    expect(computePilotAgeYears('', '2026-12-22')).toBeNull();

    for (const lang of ALL_LANGUAGES) {
      const c = MINOR_GUIDANCE_COPY[lang];
      for (const value of [c.preContactNotice, c.minorAccompanimentReminder]) {
        expect(value.trim().length, `${lang}: empty`).toBeGreaterThan(0);
        expect(value, `${lang}: wix leak`).not.toMatch(/\bwix\b/i);
        expect(value, `${lang}: Eastern Arabic-Indic digit`).not.toMatch(/[\u0660-\u0669]/);
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(value), `${lang}: ${name}`).toBe(false);
        }
      }
    }
  });

  it('renders pre-contact age notice before contact inputs in PilotManifestForm', () => {
    const html = renderEn(
      React.createElement(PilotManifestForm, {
        formId: 'wiz',
        pilot: {
          pilotName: '',
          setPilotName: vi.fn(),
          pilotEmail: '',
          setPilotEmail: vi.fn(),
          pilotPhone: '',
          setPilotPhone: vi.fn(),
          notes: '',
          setNotes: vi.fn(),
        },
        isWixSubscriptionRedemption: false,
      })
    );
    const noticeIdx = html.indexOf('data-testid="booking-pre-contact-age-notice"');
    const nameInputIdx = html.indexOf('data-testid="booking-pilot-name"');
    expect(noticeIdx).toBeGreaterThan(-1);
    expect(nameInputIdx).toBeGreaterThan(noticeIdx);
  });

  it('immediately shows pilot_too_young error without blur/submit and shows accompaniment note for ages 10–15', () => {
    hookHarness.active = true;
    const renderHookBirthday = (value: string) => {
      hookHarness.reset();
      hookHarness.active = true;
      let captured!: ReturnType<typeof useBookingBirthday>;
      renderEn(
        React.createElement(() => {
          captured = useBookingBirthday({
            packageId: 'pkg-captain-60',
            flightDate: '2026-12-27',
            subtotalIls: 690,
            wixAuthoritative: false,
            isWixSubscriptionRedemption: false,
          });
          if (value && captured.value !== value) captured.setValue(value);
          return null;
        })
      );
      hookHarness.beginRender();
      renderEn(
        React.createElement(() => {
          captured = useBookingBirthday({
            packageId: 'pkg-captain-60',
            flightDate: '2026-12-27',
            subtotalIls: 690,
            wixAuthoritative: false,
            isWixSubscriptionRedemption: false,
          });
          return null;
        })
      );
      return captured;
    };

    const tooYoung = renderHookBirthday('2020-01-01');
    expect(tooYoung.state.error).toBe('pilot_too_young');
    expect(tooYoung.errorText.length).toBeGreaterThan(0);

    const minorHtml = renderEn(
      React.createElement(BirthdayField, {
        birthday: {
          ...tooYoung,
          value: '2014-05-01', // age 12 on 2026-12-27
          errorText: '',
          bounds: { min: '1906-12-27', max: '2016-12-27' },
        },
      })
    );
    expect(minorHtml).toContain('data-testid="booking-minor-accompaniment-note"');
    expect(minorHtml).toContain('10–15');

    const adultHtml = renderEn(
      React.createElement(BirthdayField, {
        birthday: {
          ...tooYoung,
          value: '2000-05-01', // age 26
          errorText: '',
          bounds: { min: '1906-12-27', max: '2016-12-27' },
        },
      })
    );
    expect(adultHtml).not.toContain('data-testid="booking-minor-accompaniment-note"');
  });
});
