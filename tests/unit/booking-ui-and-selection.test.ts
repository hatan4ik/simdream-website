import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingUrlIntent } from '@/components/booking/hooks/use-booking-url-intent';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  applyCustomerDraftPatch,
  mergeUserContactIntoDraft,
  syncAuthUserToCustomerDraft,
  useCustomerContactSeed,
  useCustomerDraft,
} from '@/lib/customer/customer-draft';
import { hydrateBookingSchedulerCopy } from '@/lib/i18n/booking-scheduler-meta';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { translations } from '@/lib/i18n/translations';
import { getLocalizedPackages } from './_support/i18n-helpers';
import { buildBalanceBookNowPath } from '@/components/vouchers/VoucherBalanceCheckDrawer';
import { BirthdayCalculator } from '@/components/offers/BirthdayCalculator';
import { OFFERS_COPY } from '@/lib/offers/offers-copy';
import {
  WIX_DEFAULT_COUNTRY_CODE,
  patchWixCartCustomerInfo,
  patchWixCheckoutShippingContact,
} from '@/lib/wix/checkout-prefill';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';

import { stubFetchRoutes } from './_support/fetch-stub';
import { renderInLanguage } from './_support/i18n-helpers';
import { findEl, getReactHookHarness } from './_support/react-hook-harness';

const languageOverride = vi.hoisted(() => ({
  forceEnglish: false,
}));

const connection = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('next/server', () => ({ connection }));

vi.mock('react', async (importOriginal) => {
  const { getReactHookHarness, wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  const actual = await importOriginal<typeof import('react')>();
  const wrapped = wrapReactWithHookHarness(actual);
  const useId = () => (getReactHookHarness().active ? 'bday-calc-id' : actual.useId());
  const useContext = <T,>(ctx: React.Context<T>): T =>
    getReactHookHarness().active ? ((ctx as unknown as { _currentValue: T })._currentValue) : actual.useContext(ctx);
  return { ...wrapped, useId, useContext, default: { ...wrapped.default, useId, useContext } };
});

vi.mock('@/lib/i18n/use-booking-scheduler-copy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/use-booking-scheduler-copy')>();
  return {
    ...actual,
    useBookingSchedulerCopy: () => {
      if (!languageOverride.forceEnglish) return actual.useBookingSchedulerCopy();
      return hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', 'en'), 'en');
    },
    useBookingSchedulerCopyForLanguage: (lang: Parameters<typeof actual.useBookingSchedulerCopyForLanguage>[0]) => {
      if (!languageOverride.forceEnglish) return actual.useBookingSchedulerCopyForLanguage(lang);
      return hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', lang), lang);
    },
  };
});

vi.mock('@/lib/i18n/use-namespace-copy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/use-namespace-copy')>();
  return {
    ...actual,
    useNamespaceCopy: (ns: Parameters<typeof resolveNamespaceCopy>[0], ...rest: unknown[]) =>
      languageOverride.forceEnglish ? resolveNamespaceCopy(ns, 'en') : (actual.useNamespaceCopy as (...a: unknown[]) => unknown)(ns, ...rest),
    useOptionalNamespaceCopy: (ns: Parameters<typeof resolveNamespaceCopy>[0], lang: Parameters<typeof resolveNamespaceCopy>[1], enabled = true) =>
      languageOverride.forceEnglish ? (enabled ? resolveNamespaceCopy(ns, lang) : null) : actual.useOptionalNamespaceCopy(ns, lang, enabled),
  };
});

vi.mock('@/lib/i18n/language-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/language-context')>();
  return {
    ...actual,
    useLanguage: () => {
      if (!languageOverride.forceEnglish) return actual.useLanguage();
      return {
        language: 'en' as const,
        setLanguage: () => {},
        t: translations.en,
        isRTL: false,
        localizedPackages: getLocalizedPackages('en'),
      };
    },
  };
});

import BookLayout from '@/app/(public)/book/layout';
import { BirthdayStatus } from '@/components/booking/BirthdayCheckoutParts';
import { ManifestLineItems } from '@/components/booking/ManifestLineItems';
import { OrderSummary } from '@/components/booking/OrderSummary';
import { ServerIsraelTodayProvider, useServerIsraelToday } from '@/components/booking/ServerIsraelToday';
import { useBookingBirthday } from '@/components/booking/hooks/use-booking-birthday';
import { useBookingSchedule, type BookingSchedule } from '@/components/booking/hooks/use-booking-schedule';
import { useBookingSelection } from '@/components/booking/hooks/use-booking-selection';
import { useBookingUrlIntent } from '@/components/booking/hooks/use-booking-url-intent';
import { useBookingVoucher } from '@/components/booking/hooks/use-booking-voucher';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import * as bookingClient from '@/lib/booking/client';
import { useClientValue } from '@/lib/ui/use-client-value';

// ---------------------------------------------------------------------------
// useBookingSelection ?package= sync on language switch
// ---------------------------------------------------------------------------

const BASE_INTENT: BookingUrlIntent = {
  selectedRoute: undefined,
  requestedRoute: undefined,
  selectedAdventure: undefined,
  experiencesCopy: null,
  requestedAddonIds: [],
  defaultPackageSlug: 'captains-command-60',
  initialVoucherCode: '',
  wixSubscriptionRequested: false,
};

const hookHarness = getReactHookHarness();

describe('useBookingSelection ?package= sync on language switch', () => {
  beforeEach(() => {
    hookHarness.active = true;
    languageOverride.forceEnglish = true;
  });

  afterEach(() => {
    languageOverride.forceEnglish = false;
    syncAuthUserToCustomerDraft(null);
    hookHarness.reset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('preserves a user-selected duration when searchParams identity changes with the same ?package= slug', () => {
    const run = (packageParam: string, packages = SIMULATOR_PACKAGES) => {
      hookHarness.beginRender();
      const result = useBookingSelection({
        searchParams: new URLSearchParams({ package: packageParam }),
        intent: BASE_INTENT,
        localizedPackages: packages,
        localizedAddons: FLIGHT_ADDONS,
      });
      hookHarness.flushChangedEffects();
      return result;
    };

    // 1. Initial load on /book?package=captains-command-60 -> 60m package selected.
    let selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-captain-60');

    // 2. User manually selects 90m duration.
    const pkg90 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
    selection.handleSelectPackage(pkg90);
    selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');

    // 3. Language switch creates a new searchParams object & new localizedPackages array with same ?package=.
    const relocalizedPackages = SIMULATOR_PACKAGES.map((p) => ({ ...p, title: `EN ${p.title}` }));
    selection = run('captains-command-60', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');
    expect(selection.activePackage.title).toBe(`EN ${pkg90.title}`);

    // 4. Navigating to a genuinely different ?package= updates selection on next render.
    run('discovery-30', relocalizedPackages);
    selection = run('discovery-30', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-discovery-30');

    // 5. #15a: Clearing ?package= while /book stays mounted (e.g., PRO -> Navbar /book) resets to default recreational package.
    run('pkg-pro-60', relocalizedPackages);
    selection = run('pkg-pro-60', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-pro-60');
    const runWithoutPackage = () => {
      hookHarness.beginRender();
      const result = useBookingSelection({
        searchParams: new URLSearchParams(),
        intent: BASE_INTENT,
        localizedPackages: relocalizedPackages,
        localizedAddons: FLIGHT_ADDONS,
      });
      hookHarness.flushChangedEffects();
      return result;
    };
    runWithoutPackage();
    selection = runWithoutPackage();
    expect(selection.selectedPackage.id).toBe('pkg-captain-60');
  });

  it.each([
    ['legacy ID', 'pkg-ultimate-90'],
    ['canonical slug', 'ultimate-aviator-90'],
  ])('selects 90m package and prefills SDGC code for %s ?package=%s&code=SDGC-90-ABCD2345', (_label, pkgParam) => {
    const params = new URLSearchParams({ package: pkgParam, code: 'SDGC-90-ABCD2345' });
    hookHarness.beginRender();
    const intent = useBookingUrlIntent(params);
    expect(intent.initialVoucherCode).toBe('SDGC-90-ABCD2345');

    hookHarness.reset();
    hookHarness.active = true;
    hookHarness.beginRender();
    const selection = useBookingSelection({
      searchParams: params,
      intent,
      localizedPackages: SIMULATOR_PACKAGES,
      localizedAddons: FLIGHT_ADDONS,
    });
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');
  });

  it.each([
    ['no ?package=', new URLSearchParams({ route: 'route-new-seven-wonders' })],
    ['?package=captains-command-60', new URLSearchParams({ package: 'captains-command-60', route: 'route-new-seven-wonders' })],
  ])('synchronously resolves 90m on-request route (%s) to pkg-ultimate-90 and locks out 30/45/60m', (_label, params) => {
    hookHarness.beginRender();
    const intent = useBookingUrlIntent(params);
    expect(intent.requestedRoute?.id).toBe('route-new-seven-wonders');
    expect(intent.requestedRoute?.minimumSessionMinutes).toBe(90);

    hookHarness.reset();
    hookHarness.active = true;
    hookHarness.beginRender();
    const selection = useBookingSelection({
      searchParams: params,
      intent,
      localizedPackages: SIMULATOR_PACKAGES,
      localizedAddons: FLIGHT_ADDONS,
    });
    // Synchronous on first render (no flushChangedEffects needed -> zero extraneous 60m /api/slots fetch).
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');
    expect(selection.activePackage.durationMinutes).toBe(90);
    expect(selection.scopedPackages.map((p) => p.durationMinutes)).toEqual([90, 120]);
  });

  it('keeps 60m available for 60m on-request routes such as route-israel-home-skies', () => {
    const params = new URLSearchParams({ route: 'route-israel-home-skies' });
    hookHarness.beginRender();
    const intent = useBookingUrlIntent(params);
    expect(intent.requestedRoute?.id).toBe('route-israel-home-skies');

    hookHarness.reset();
    hookHarness.active = true;
    hookHarness.beginRender();
    const selection = useBookingSelection({
      searchParams: params,
      intent,
      localizedPackages: SIMULATOR_PACKAGES,
      localizedAddons: FLIGHT_ADDONS,
    });
    expect(selection.selectedPackage.id).toBe('pkg-captain-60');
    expect(selection.scopedPackages.map((p) => p.durationMinutes)).toEqual([60, 90, 120]);
  });

  it('lets guests pick, toggle, and clear any included World Trio inside /book and clears 90m picks if switching down to 60m', () => {
    const params = new URLSearchParams({ package: 'ultimate-aviator-90' });
    hookHarness.beginRender();
    const intent = useBookingUrlIntent(params);
    expect(intent.requestedRoute).toBeUndefined();

    hookHarness.reset();
    hookHarness.active = true;
    const renderSel = () => {
      hookHarness.beginRender();
      const result = useBookingSelection({
        searchParams: params,
        intent,
        localizedPackages: SIMULATOR_PACKAGES,
        localizedAddons: FLIGHT_ADDONS,
      });
      hookHarness.flushChangedEffects();
      return result;
    };

    let sel = renderSel();
    expect(sel.activeRequestedRoute).toBeUndefined();

    sel.handleSelectIncludedRoute('route-spaceports-test-pilots');
    sel = renderSel();
    expect(sel.activeRequestedRoute?.id).toBe('route-spaceports-test-pilots');

    // Switching down to 60m automatically clears a 90m-only included pick.
    const captain60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
    sel.handleSelectPackage(captain60);
    sel = renderSel();
    sel = renderSel();
    expect(sel.activeRequestedRoute).toBeUndefined();

    // Selecting a 60m included trio works on 60m and toggles off when clicked again.
    sel.handleSelectIncludedRoute('route-israel-home-skies');
    sel = renderSel();
    expect(sel.activeRequestedRoute?.id).toBe('route-israel-home-skies');
    sel.handleSelectIncludedRoute('route-israel-home-skies');
    sel = renderSel();
    expect(sel.activeRequestedRoute).toBeUndefined();
  });

  it('useBookingVoucher auto-switches SDGC-* from Gift Card tab to coupon, appends duration on not-eligible, and blocks stacking with Birthday/Loyalty', async () => {
    const draftObj = { inputKey: 'k1', cartId: 'cart-1', totalIls: 850 };
    const ensureDraft = vi.fn(async () => draftObj);
    const setDraft = vi.fn();
    const renderVoucher = (overrides: Partial<Parameters<typeof useBookingVoucher>[0]> = {}) => {
      hookHarness.beginRender();
      const res = useBookingVoucher({
        initialVoucherCode: '',
        isWixSubscriptionRedemption: false,
        canUseWixNativeCheckout: true,
        birthdayDiscountApplied: false,
        loyaltyDiscountApplied: false,
        pilotName: 'Ada Lovelace',
        pilotEmail: 'ada@example.com',
        pilotPhone: '0547773074',
        draft: { draft: draftObj, activeDraft: draftObj, setDraft, ensureDraft },
        copy: translations.en.booking,
        ...overrides,
      });
      hookHarness.flushChangedEffects();
      return res;
    };

    // 1. Entering SDGC-* on the Gift Card tab auto-switches to coupon AND shows coupon error copy on throw (stale-closure fix)
    vi.spyOn(bookingClient, 'applyCouponToDraft').mockRejectedValueOnce(new Error('invalid coupon'));
    let v = renderVoucher();
    v.selectCodeKind('gift-card');
    v = renderVoucher();
    expect(v.wixCheckoutCodeKind).toBe('gift-card');
    await v.verifyVoucher('SDGC-90-BADCODE1');
    v = renderVoucher();
    expect(v.wixCheckoutCodeKind).toBe('coupon');
    expect(v.voucherError).toBe(translations.en.booking.wixCouponVerifyFailed);

    // 2. Wrong-package `not-eligible` appends localized certificate duration `(90 min)`
    vi.spyOn(bookingClient, 'applyCouponToDraft').mockResolvedValueOnce({ kind: 'not-eligible', draft: draftObj });
    await v.verifyVoucher('SDGC-90-WRONGPKG');
    v = renderVoucher();
    expect(v.voucherError).toBe(`${translations.en.booking.wixCouponNotEligible} (90 ${translations.en.booking.minutesShort})`);

    // 3. `couponBlockedByOffer` blocks stacking SDGC-* with Birthday OR Loyalty without calling ensureDraft
    for (const offerFlags of [{ birthdayDiscountApplied: true }, { loyaltyDiscountApplied: true }]) {
      hookHarness.reset();
      hookHarness.active = true;
      ensureDraft.mockClear();
      v = renderVoucher(offerFlags);
      v.selectCodeKind('gift-card');
      v = renderVoucher(offerFlags);
      await v.verifyVoucher('SDGC-90-BLOCKED1');
      v = renderVoucher(offerFlags);
      expect(ensureDraft).not.toHaveBeenCalled();
      expect(v.voucherError.length).toBeGreaterThan(0);
    }

    // 4. #2: Daytime Special 45m (`pkg-promo-45`) disables promo coupons while keeping Gift Cards allowed
    hookHarness.reset();
    hookHarness.active = true;
    v = renderVoucher({ activePackageId: 'pkg-promo-45' });
    v = renderVoucher({ activePackageId: 'pkg-promo-45' });
    expect(v.birthdayCouponBlocked).toBe(true);
    expect(v.wixCheckoutCodeKind).toBe('gift-card');
    v.selectCodeKind('coupon');
    v = renderVoucher({ activePackageId: 'pkg-promo-45' });
    expect(v.wixCheckoutCodeKind).toBe('gift-card');
    expect(v.voucherError).toBe(translations.en.booking.wixCouponNotEligible);
    ensureDraft.mockClear();
    await v.verifyVoucher('SDGC-60-PROMO451');
    expect(ensureDraft).not.toHaveBeenCalled();

    // 5. #1d: Entering a birthday-month DOB MUST NOT wipe a prefilled SDGC-* initialVoucherCode
    hookHarness.reset();
    hookHarness.active = true;
    v = renderVoucher({ initialVoucherCode: 'SDGC-60-A7K3M9Q2', birthdayDiscountApplied: false });
    expect(v.voucherCode).toBe('SDGC-60-A7K3M9Q2');
    v = renderVoucher({ initialVoucherCode: 'SDGC-60-A7K3M9Q2', birthdayDiscountApplied: true });
    v = renderVoucher({ initialVoucherCode: 'SDGC-60-A7K3M9Q2', birthdayDiscountApplied: true });
    expect(v.voucherCode).toBe('SDGC-60-A7K3M9Q2');
  });

  it('#1: useBookingBirthday supports manual opt-out, SDGC-* auto-suppress, null pricing claim, and 7-locale BirthdayStatus controls', async () => {
    stubFetchRoutes([]);
    const renderBday = (overrides: Partial<Parameters<typeof useBookingBirthday>[0]> = {}) => {
      hookHarness.beginRender();
      const res = useBookingBirthday({
        packageId: 'pkg-captain-60',
        flightDate: '2026-11-15',
        subtotalIls: 690,
        wixAuthoritative: false,
        canUseWixNativeCheckout: false,
        isWixSubscriptionRedemption: false,
        ...overrides,
      });
      hookHarness.flushChangedEffects();
      return res;
    };

    let bday = renderBday();
    bday.setValue('1990-11-10');
    bday = renderBday();
    expect(bday.discountIls).toBeGreaterThan(0);
    expect(bday.statusKind).toBe('banner');
    expect(bday.state.birthday).toEqual({ month: 11, day: 10 });

    // Manual opt-out suppresses discount while keeping DOB valid for age 10+ and returning null claim
    bday.setBirthdayOptOut(true);
    bday = renderBday();
    expect(bday.discountIls).toBe(0);
    expect(bday.state.status).toBe('valid');
    expect(bday.state.applied).toBe(false);
    expect(bday.state.birthday).toEqual({ month: 11, day: 10 });
    expect(bday.statusKind).toBe('opted_out');
    expect(bday.suppressedByGiftCert).toBe(false);
    await expect(bday.createWixBirthdayPricingClaim({ email: 'a@b.com', phone: '0501234567' })).resolves.toBeNull();

    // BirthdayStatus renders re-enable button when manually opted out, and omits it when auto-suppressed by SDGC-*
    const optedOutHtml = renderToStaticMarkup(React.createElement(BirthdayStatus, { id: 'b-st', birthday: bday }));
    expect(optedOutHtml).toContain('data-birthday-opted-out');
    expect(optedOutHtml).toContain('data-birthday-reenable');
    expect(optedOutHtml).not.toMatch(/\bwix\b/i);

    bday.setBirthdayOptOut(false);
    bday = renderBday();
    expect(bday.discountIls).toBeGreaterThan(0);
    const bannerHtml = renderToStaticMarkup(React.createElement(BirthdayStatus, { id: 'b-st', birthday: bday }));
    expect(bannerHtml).toContain('data-birthday-opt-out');

    // Auto-suppress on SDGC-* Flight Gift Certificate
    bday = renderBday({ suppressDiscount: true });
    expect(bday.discountIls).toBe(0);
    expect(bday.statusKind).toBe('opted_out');
    expect(bday.suppressedByGiftCert).toBe(true);
    const suppressedHtml = renderToStaticMarkup(React.createElement(BirthdayStatus, { id: 'b-st', birthday: bday }));
    expect(suppressedHtml).toContain('data-birthday-opted-out');
    expect(suppressedHtml).not.toContain('data-birthday-reenable');
    bday.setValue('');
  });
});

// ---------------------------------------------------------------------------
// Booking first paint (SSR Israel today & loading state)
// ---------------------------------------------------------------------------

// `/book` used to serve only a placeholder: the calendar waited for the browser's clock, so nothing
// of the booking frame painted before every script had loaded. The server now supplies Israel's date
// for the first HTML, and the browser re-reads its own clock after hydration.

const PACKAGES_HE = getLocalizedPackages('he');
const CAPTAIN_60 = PACKAGES_HE.find((pkg) => pkg.id === 'pkg-captain-60') as SimulatorPackage;

function serverRenderedSchedule(serverToday: string | null): BookingSchedule {
  let captured: BookingSchedule | undefined;
  function Probe() {
    captured = useBookingSchedule({ selectedPackage: CAPTAIN_60, requiredMissionMinutes: CAPTAIN_60.durationMinutes });
    return null;
  }
  const probe = React.createElement(Probe);
  renderToStaticMarkup(
    serverToday === null ? probe : React.createElement(ServerIsraelTodayProvider, { value: serverToday, children: probe })
  );
  if (!captured) throw new Error('the schedule hook did not render');
  return captured;
}

describe('useClientValue & booking schedule in first HTML', () => {
  it('renders server-supplied value (or null when omitted) in useClientValue', () => {
    const serverRendered = (serverValue?: string) => {
      function Probe() {
        const value = serverValue === undefined ? useClientValue(() => 'browser') : useClientValue(() => 'browser', serverValue);
        return React.createElement('i', null, String(value));
      }
      return renderToStaticMarkup(React.createElement(Probe));
    };
    expect(serverRendered('2026-11-27')).toBe('<i>2026-11-27</i>');
    expect(serverRendered()).toBe('<i>null</i>');
  });

  it('opens on the next Israel day, crosses year-end, stays loading while idle, and handles null serverToday', () => {
    const schedule = serverRenderedSchedule('2026-11-27');
    expect(schedule).toMatchObject({ browserIsraelToday: '2026-11-27', calendarTodayYmd: '2026-11-27', selectedDate: '2026-11-28', loadingSlots: true, slotsState: 'idle' });
    expect(serverRenderedSchedule('2026-12-31').selectedDate).toBe('2027-01-01');
    expect(serverRenderedSchedule(null)).toMatchObject({ browserIsraelToday: null, selectedDate: '' });
  });
});

describe('the calendar while departures load', () => {
  const calendarHtml = (loading: boolean) =>
    renderInLanguage(
      'he',
      React.createElement(KantorovichCalendarScheduler, {
        selectedDate: '2026-11-28', calendarTodayYmd: '2026-11-27', onSelectDate: () => undefined,
        selectedPackage: CAPTAIN_60, packages: PACKAGES_HE, onSelectPackage: () => undefined,
        slots: [], selectedSlot: null, onSelectSlot: () => undefined, durationAvailability: {}, loading,
      })
    );

  it('shows calendar + loading grid without empty-day claims while loading, and empty message once loaded', () => {
    const loadingHtml = calendarHtml(true);
    for (const token of ['data-calendar-date="2026-11-28"', 'data-booking-duration="60"', 'animate-pulse']) expect(loadingHtml).toContain(token);
    for (const absent of ['אין שעות פנויות למשך טיסה זה בתאריך שנבחר.', '0 שעות פנויות', '0 מקומות היום']) expect(loadingHtml).not.toContain(absent);

    const emptyHtml = calendarHtml(false);
    expect(emptyHtml).toContain('אין שעות פנויות למשך טיסה זה בתאריך שנבחר.');
    expect(emptyHtml).toContain('0 שעות פנויות');
  });
});

describe('the /book layout', () => {
  afterEach(() => {
    vi.useRealTimers();
    connection.mockClear();
  });

  it("reads Israel's date for each request, never once at build time", async () => {
    vi.useFakeTimers();
    const Probe = () => React.createElement('i', null, String(useServerIsraelToday()));
    vi.setSystemTime(new Date('2026-11-27T21:59:00Z')); // 23:59 IST
    expect(renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }))).toBe('<i>2026-11-27</i>');
    vi.setSystemTime(new Date('2026-11-27T22:01:00Z')); // 00:01 IST
    expect(renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }))).toBe('<i>2026-11-28</i>');
    expect(connection).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// OrderSummary add-on remove button
// ---------------------------------------------------------------------------

const SUMMARY_ADDONS: FlightAddon[] = [
  { id: 'addon-cold-dark', name: 'Cold & Dark Startup', description: 'Full pre-flight cockpit initialization.', priceIls: 150, durationMinutes: 15, icon: 'Zap' },
];
const SUMMARY_SLOT: FlightSlot = {
  id: 'slot-1015', date: '2026-11-09', startTime: '10:15', endTime: '11:15', reservedEndTime: '11:30',
  durationMinutes: 60, totalReservedMinutes: 75, available: true, blockPeriod: 'morning', blockLabel: 'Block 1',
  isPrimeTime: false, dynamicPriceIls: 690, basePriceIls: 690, yieldPerMinIls: 11.5, maxAvailableMinutes: 120,
};
const SUMMARY_MANIFEST: MissionManifestCalculation = {
  cleanPackageTitle: "Captain's Command 60", baseDurationMinutes: 60, addonsDurationMinutes: 15, totalDurationMinutes: 75,
  startTime: '10:15', effectiveEndTime: '11:30', maxAvailableMinutes: 120, basePriceIls: 690, addonsPriceIls: 150,
  subtotalIls: 840, discountIls: 0, totalIls: 840,
  selectedAddonItems: [{ addon: SUMMARY_ADDONS[0], durationMinutes: 15, priceIls: 150 }],
};

describe('OrderSummary add-on remove button', () => {
  beforeEach(() => { languageOverride.forceEnglish = true; });
  afterEach(() => { languageOverride.forceEnglish = false; });

  const summaryProps = (onRemoveAddon?: (id: string) => void) => ({
    manifest: SUMMARY_MANIFEST, selectedDate: '2026-11-09', selectedSlot: SUMMARY_SLOT,
    selectedAddonIds: ['addon-cold-dark'], addons: SUMMARY_ADDONS, ...(onRemoveAddon ? { onRemoveAddon } : {}),
    discount: { amountIls: 0, label: '', code: undefined }, totalIls: 840, redeem: null, children: null,
  });

  it('omits the remove button without onRemoveAddon, and renders/invokes it when provided', () => {
    expect(renderInLanguage('en', React.createElement(OrderSummary, summaryProps()))).not.toContain('aria-label="Remove Cold &amp; Dark Startup"');

    const onRemoveAddon = vi.fn();
    const props = summaryProps(onRemoveAddon);
    expect(renderToStaticMarkup(React.createElement(OrderSummary, props))).toContain('aria-label="Remove Cold &amp; Dark Startup"');
    const lineItemsEl = findEl(OrderSummary(props), (el) => el.type === ManifestLineItems);
    expect(lineItemsEl).not.toBeNull();
    const removeButton = findEl(
      ManifestLineItems(lineItemsEl!.props as unknown as Parameters<typeof ManifestLineItems>[0]),
      (el) => el.type === 'button' && el.props?.['aria-label'] === 'Remove Cold & Dark Startup'
    );
    expect(removeButton).not.toBeNull();
    (removeButton!.props!.onClick as (() => void) | undefined)?.();
    expect(onRemoveAddon).toHaveBeenCalledTimes(1);
    expect(onRemoveAddon).toHaveBeenCalledWith('addon-cold-dark');

    const discountHtml = renderToStaticMarkup(
      React.createElement(OrderSummary, {
        ...props,
        discount: { amountIls: 100, label: 'Promo', code: 'SD-FLY100' },
        totalIls: 740,
      })
    );
    expect(discountHtml).toContain('<bdi dir="ltr">SD-FLY100</bdi>');
  });
});

// ---------------------------------------------------------------------------
// Customer draft state & checkout prefill
// ---------------------------------------------------------------------------

describe('customer draft state & checkout prefill', () => {
  it('merges authenticated profile fields only where empty and applies partial patches cleanly', () => {
    expect(
      mergeUserContactIntoDraft(
        { fullName: '', email: 'custom@example.com', phone: '', birthDate: '1990-05-15' },
        { fullName: 'Avi Cohen', email: 'profile@example.com', phone: '+972547654321' }
      )
    ).toEqual({ fullName: 'Avi Cohen', email: 'custom@example.com', phone: '+972547654321', birthDate: '1990-05-15' });

    const initial = { fullName: 'Avi Cohen', email: 'avi@example.com', phone: '', birthDate: '' };
    expect(applyCustomerDraftPatch(initial, { phone: '054-765-4321', birthDate: '1990-05-15' })).toEqual({
      fullName: 'Avi Cohen', email: 'avi@example.com', phone: '054-765-4321', birthDate: '1990-05-15',
    });
    expect(mergeUserContactIntoDraft(initial, null)).toBe(initial);
  });

  it('wipes all PII on sign-out and user-switch, emits store changes on patches, and serves EMPTY_DRAFT during SSR', () => {
    // SSR uses getServerSnapshot (always EMPTY_DRAFT, never leaks module-level state)
    function SsrProbe() {
      const { draft } = useCustomerDraft();
      return React.createElement('i', null, JSON.stringify(draft));
    }
    expect(renderToStaticMarkup(React.createElement(SsrProbe))).toBe(
      '<i>{&quot;fullName&quot;:&quot;&quot;,&quot;email&quot;:&quot;&quot;,&quot;phone&quot;:&quot;&quot;,&quot;birthDate&quot;:&quot;&quot;}</i>'
    );

    hookHarness.active = true;
    try {
      const onSeed = vi.fn();
      const renderDraft = () => {
        hookHarness.beginRender();
        const res = useCustomerContactSeed(onSeed);
        hookHarness.flushChangedEffects();
        return res;
      };

      // Initial empty render does not fire onSeed
      let state = renderDraft();
      expect(state.draft).toEqual({ fullName: '', email: '', phone: '', birthDate: '' });
      expect(onSeed).not.toHaveBeenCalled();

      // Sign in as User A -> seeds draft and notifies subscriber
      syncAuthUserToCustomerDraft({ id: 'user-a', fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111' });
      const notificationsAfterA = hookHarness.storeNotifications;
      expect(notificationsAfterA).toBeGreaterThan(0);
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111', birthDate: '' });
      expect(onSeed).toHaveBeenLastCalledWith({ fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111' });

      // Patch birthDate + no-op identical patch does not emit redundant notification
      state.updateCustomerDraft({ birthDate: '1990-05-15' });
      const notificationsAfterBirthDate = hookHarness.storeNotifications;
      expect(notificationsAfterBirthDate).toBe(notificationsAfterA + 1);
      state.updateCustomerDraft({ birthDate: '1990-05-15' });
      expect(hookHarness.storeNotifications).toBe(notificationsAfterBirthDate);
      state = renderDraft();
      expect(state.draft.birthDate).toBe('1990-05-15');

      // User switch (User A -> User B) wipes ALL of User A's PII including birthDate & phone
      syncAuthUserToCustomerDraft({ id: 'user-b', fullName: 'Bob Aviator', email: 'bob@example.com' });
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: 'Bob Aviator', email: 'bob@example.com', phone: '', birthDate: '' });

      // Sign-out (User B -> null) wipes ALL PII back to EMPTY_DRAFT
      syncAuthUserToCustomerDraft(null);
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: '', email: '', phone: '', birthDate: '' });
    } finally {
      syncAuthUserToCustomerDraft(null);
      hookHarness.reset();
    }
  });

  it('always sets IL country with empty subdivision/postalCode on Cart V2 and Checkout V1 patches', async () => {
    expect(WIX_DEFAULT_COUNTRY_CODE).toBe('IL');
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchWithAuth = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
      return new Response('{}', { status: 200 });
    });

    await patchWixCartCustomerInfo(fetchWithAuth, 'cart-1', {
      firstName: 'Avi',
      lastName: 'Cohen',
      email: 'avi@example.com',
      phone: '+972547654321',
      birthDate: '1990-05-15',
    });
    await patchWixCheckoutShippingContact(fetchWithAuth, 'cart-1', {
      firstName: 'Avi',
      lastName: 'Cohen',
      phone: '+972547654321',
    });

    expect(calls[0]?.body).toMatchObject({
      cart: {
        deliveryInfo: { address: { country: 'IL', subdivision: '', postalCode: '' } },
        paymentInfo: { billingAddress: { country: 'IL', subdivision: '', postalCode: '' } },
      },
    });
    expect((calls[0]?.body.cart as Record<string, unknown>).extendedFields).toBeUndefined();
    expect(calls[1]?.body).toEqual({
      cart: {
        id: 'cart-1',
        extendedFields: { namespaces: { _user_fields: { form_field: '1990-05-15' } } },
      },
    });
    expect(calls[2]?.body).toEqual({
      checkout: {
        billingInfo: {
          address: { country: 'IL', subdivision: '', postalCode: '' },
          contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972547654321' },
        },
        shippingInfo: {
          shippingDestination: {
            address: { country: 'IL', subdivision: '', postalCode: '' },
            contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972547654321' },
          },
        },
      },
    });
  });

  it('builds /book handoff links preserving promo coupons (never Gift Cards) and keeps /offers BirthdayCalculator strictly local', () => {
    expect(buildBalanceBookNowPath({ kind: 'wix-coupon', code: '100-OFF' })).toBe('/book?code=100-OFF');
    expect(buildBalanceBookNowPath({ kind: 'wix-coupon', code: 'SDGC-90-AB12CD34', scopedPackageId: 'pkg-ultimate-90' }, 'ultimate-aviator-90')).toBe(
      '/book?package=ultimate-aviator-90&code=SDGC-90-AB12CD34'
    );
    expect(buildBalanceBookNowPath({ kind: 'wix-gift-card', code: '****9876' })).toBe('/book');
    expect(buildBalanceBookNowPath(null)).toBe('/book');

    // BirthdayCalculator MUST stay strictly local (never reads from or writes to customerDraft.birthDate)
    hookHarness.reset();
    hookHarness.active = true;
    languageOverride.forceEnglish = true;
    try {
      hookHarness.beginRender();
      useCustomerDraft().updateCustomerDraft({ birthDate: '1991-08-22' });

      hookHarness.reset();
      hookHarness.active = true;
      const renderCalc = () => {
        hookHarness.beginRender();
        const tree = BirthdayCalculator({ copy: OFFERS_COPY.en, language: 'en' });
        hookHarness.flushChangedEffects();
        return tree;
      };

      renderCalc();
      const hydratedTree = renderCalc();
      const birthInput = findEl(
        hydratedTree,
        (el) => el.type === 'input' && el.props?.type === 'date' && el.props?.id === 'bday-calc-id-birth'
      );
      expect(birthInput?.props?.value).toBe('');

      (birthInput!.props!.onChange as (e: { target: { value: string } }) => void)({
        target: { value: '1988-03-14' },
      });
      const updatedTree = renderCalc();
      const updatedBirthInput = findEl(
        updatedTree,
        (el) => el.type === 'input' && el.props?.type === 'date' && el.props?.id === 'bday-calc-id-birth'
      );
      expect(updatedBirthInput?.props?.value).toBe('1988-03-14');
      hookHarness.beginRender();
      expect(useCustomerDraft().draft.birthDate).toBe('1991-08-22');
    } finally {
      languageOverride.forceEnglish = false;
      syncAuthUserToCustomerDraft(null);
      hookHarness.reset();
    }
  });
});
