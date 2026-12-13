import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookLayout from '@/app/(public)/book/layout';
import { AddonCard } from '@/components/booking/AddonCard';
import { DateSlotStep } from '@/components/booking/DateSlotStep';
import { RouteIntentBanner } from '@/components/booking/RouteIntentBanner';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import {
  ServerIsraelTodayProvider,
  useServerBirthdayPricingEnabled,
} from '@/components/booking/ServerIsraelToday';
import { useBookingBirthday } from '@/components/booking/hooks/use-booking-birthday';
import { useBookingCheckout } from '@/components/booking/hooks/use-booking-checkout';
import { useBookingVoucher } from '@/components/booking/hooks/use-booking-voucher';
import { useWixCheckoutDraft } from '@/components/booking/hooks/use-wix-checkout-draft';
import { BlogConversionCta } from '@/components/blog/BlogConversionCta';
import { formatCrewDate } from '@/components/crew-club/format-crew-date';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { StorefrontAddonCard } from '@/components/scheduler/StorefrontAddonCard';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { AuthProvider } from '@/lib/auth/auth-context';
import { getUpgradePromoCopy, WixDraftPrepareError } from '@/lib/booking/client';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { EXPERIENCES_NAMESPACE_COPY } from '@/lib/data/experience-routes-namespace';
import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { translations } from '@/lib/i18n/translations';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import { previewAddonUpgrade } from '@/lib/scheduler/mission-upgrade-promo';
import * as checkoutClient from '@/lib/wix/booking-checkout-client';
import { WixBookingCheckoutClientError } from '@/lib/wix/booking-checkout-client';
import * as memberClient from '@/lib/wix/member-client';
import * as memberClientConfig from '@/lib/wix/member-client-config';

const connectionMock = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('next/server', () => ({ connection: connectionMock }));

const CAPTAIN_60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
const COLD_DARK = FLIGHT_ADDONS.find((a) => a.id === 'addon-cold-dark')!;
const SLOT_1000 = {
  id: 'slot-1000',
  date: '2026-12-27',
  startTime: '10:00',
  endTime: '11:00',
  reservedEndTime: '11:00',
  durationMinutes: 60,
  totalReservedMinutes: 60,
  available: true,
  blockPeriod: 'morning' as const,
  blockLabel: 'Wix availability',
  isPrimeTime: false,
  dynamicPriceIls: 690,
  basePriceIls: 690,
  yieldPerMinIls: 11.5,
  disabledReason: null,
  maxAvailableMinutes: 180,
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  connectionMock.mockClear();
});

describe('useBookingCheckout draft & auth session recovery', () => {
  function captureCheckout(
    setDraft: React.Dispatch<React.SetStateAction<{ inputKey: string; cartId: string; totalIls: number } | null>>
  ) {
    let captured!: ReturnType<typeof useBookingCheckout>;
    function Probe() {
      captured = useBookingCheckout({
        activePackage: CAPTAIN_60,
        selectedDate: '2026-12-27',
        selectedSlot: SLOT_1000,
        pilot: {
          pilotName: 'Ada Lovelace',
          setPilotName: vi.fn(),
          pilotEmail: 'ada@example.com',
          setPilotEmail: vi.fn(),
          pilotPhone: '0547773074',
          setPilotPhone: vi.fn(),
          notes: '',
          setNotes: vi.fn(),
        },
        selectedAddons: [],
        addons: FLIGHT_ADDONS,
        activeRequestedRoute: undefined,
        isWixSubscriptionRedemption: false,
        canUseWixNativeCheckout: true,
        requiresUnsupportedLocalCheckout: false,
        voucher: {
          canUseWixNativeCheckout: true,
          voucherCode: '',
          setVoucherCode: vi.fn(),
          voucherDiscount: 0,
          voucherError: '',
          setVoucherError: vi.fn(),
          voucherSuccess: '',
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
          canAddAnotherCode: true,
          appliedCodeDisplay: '',
          appliedCodeLabel: '',
        },
        wixDraft: {
          draft: { inputKey: 'k1', cartId: 'stale-cart', totalIls: 690 },
          activeDraft: { inputKey: 'k1', cartId: 'stale-cart', totalIls: 690 },
          setDraft,
          ensureDraft: vi.fn(async () => ({ inputKey: 'k1', cartId: 'stale-cart', totalIls: 690 })),
        },
        wixSubscriptionCopy: WIX_SUBSCRIPTION_BOOKING_COPY.en,
        language: 'en',
        copy: translations.en.booking,
        onSlotMissing: vi.fn(),
      });
      return null;
    }
    renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));
    return captured;
  }

  it('clears the cached Wix draft on non-offline failure after ensureDraft()', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { assign: vi.fn() } });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockRejectedValueOnce(
      new WixBookingCheckoutClientError('Cart expired', 404)
    );
    const setDraft = vi.fn();
    const checkout = captureCheckout(setDraft);

    await checkout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);

    expect(setDraft).toHaveBeenCalledWith(null);
  });

  it('clears both the draft and the stale Wix member session on 401/403 WixBookingCheckoutClientError', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { assign: vi.fn() } });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockRejectedValueOnce(
      new WixBookingCheckoutClientError('Unauthorized', 401)
    );
    const setDraft = vi.fn();
    const checkout = captureCheckout(setDraft);

    await checkout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);

    expect(setDraft).toHaveBeenCalledWith(null);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
  });

  it('preserves the cached draft on offline TypeError so a reconnect retry can reuse it', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { assign: vi.fn() } });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const setDraft = vi.fn();
    const checkout = captureCheckout(setDraft);

    await checkout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);

    expect(setDraft).not.toHaveBeenCalled();
  });
});

describe('BookLayout & useBookingBirthday synchronous capability propagation', () => {
  it('passes birthdayDiscountEnabled=true from BookLayout when provider env is configured', async () => {
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '11111111-1111-4111-8111-111111111111');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', '22222222-2222-4222-8222-222222222222');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '0'.repeat(32));
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----');

    function Probe() {
      return React.createElement('span', null, String(useServerBirthdayPricingEnabled()));
    }
    const html = renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }));
    expect(html).toBe('<span>true</span>');
  });

  it('resolves mode=wix-pricing synchronously on first render when provider context is true', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    let capturedMode = '';
    function Probe() {
      const birthday = useBookingBirthday({
        packageId: 'pkg-captain-60',
        flightDate: '2026-12-27',
        subtotalIls: 690,
        wixAuthoritative: true,
        canUseWixNativeCheckout: true,
        isWixSubscriptionRedemption: false,
      });
      capturedMode = birthday.mode;
      return null;
    }

    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(ServerIsraelTodayProvider, {
          value: '2026-12-26',
          birthdayDiscountEnabled: true,
          children: React.createElement(Probe),
        })
      )
    );

    expect(capturedMode).toBe('wix-pricing');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('keeps isolated fallback fail-closed when rendered outside ServerIsraelTodayProvider', () => {
    let capturedMode = '';
    function Probe() {
      const birthday = useBookingBirthday({
        packageId: 'pkg-captain-60',
        flightDate: '2026-12-27',
        subtotalIls: 690,
        wixAuthoritative: true,
        canUseWixNativeCheckout: true,
        isWixSubscriptionRedemption: false,
      });
      capturedMode = birthday.mode;
      return null;
    }

    renderToStaticMarkup(
      React.createElement(LanguageProvider, { initialLanguage: 'en', children: React.createElement(Probe) })
    );
    expect(capturedMode).toBe('wix');
  });
});

describe('useSubscriptionCheckout auth retry discipline', () => {
  function captureBuySubscription() {
    let buy!: ReturnType<typeof useSubscriptionCheckout>['buySubscription'];
    function Probe() {
      buy = useSubscriptionCheckout().buySubscription;
      return null;
    }
    renderToStaticMarkup(
      React.createElement(LanguageProvider, { initialLanguage: 'en', children: React.createElement(Probe) })
    );
    return buy;
  }

  it('never downgrades a signed-in member to anonymous checkout on a transient 500 error', async () => {
    const fakeWindow = {
      location: { origin: 'https://simdream.test', href: 'https://simdream.test/subscriptions', assign: vi.fn() },
      sessionStorage: { getItem: vi.fn(() => '{}'), removeItem: vi.fn() },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    vi.stubGlobal('window', fakeWindow);
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    vi.spyOn(memberClientConfig, 'hasStoredWixMemberSession').mockReturnValue(true);
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({
      auth: { loggedIn: () => true, setTokens: vi.fn() },
      redirects: {
        createRedirectSession: vi.fn().mockRejectedValueOnce({ details: { httpStatus: 500 } }),
      },
    } as never);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ wixMemberCheckout: true, wixPlanId: 'plan-1' }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const buy = captureBuySubscription();
    await buy({ id: 'flight-foundations-5x60', audience: 'consumer' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(notifySpy).not.toHaveBeenCalled();
    expect(fakeWindow.location.href).toContain('/contact?subject=subscription&plan=flight-foundations-5x60');
  });

  it('clears session, notifies auth state, and retries anonymous hosted checkout on 401', async () => {
    const fakeWindow = {
      location: { origin: 'https://simdream.test', href: 'https://simdream.test/subscriptions', assign: vi.fn() },
      sessionStorage: { getItem: vi.fn(() => '{}'), removeItem: vi.fn() },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    vi.stubGlobal('window', fakeWindow);
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    vi.spyOn(memberClientConfig, 'hasStoredWixMemberSession').mockReturnValue(true);
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({
      auth: { loggedIn: () => true, setTokens: vi.fn() },
      redirects: {
        createRedirectSession: vi.fn().mockRejectedValueOnce({ details: { httpStatus: 401 } }),
      },
    } as never);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ wixMemberCheckout: true, wixPlanId: 'plan-1' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ checkoutUrl: 'https://pay.wix.test/plan-hosted' }), { status: 200 })
      );
    vi.stubGlobal('fetch', fetchMock);

    const buy = captureBuySubscription();
    await buy({ id: 'flight-foundations-5x60', audience: 'consumer' });

    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ wixMemberCheckout: false });
    expect(fakeWindow.location.href).toBe('https://pay.wix.test/plan-hosted');
  });
});

describe('Booking UI component invariants (AddonCard, StorefrontAddonCard, RouteIntentBanner)', () => {
  it('renders tierSoldOutToday instead of contradictory max-slot text when 90m tier is sold out on a 180m window', () => {
    const preview = previewAddonUpgrade({
      pkg: CAPTAIN_60,
      selectedAddonIds: [],
      candidateAddon: COLD_DARK,
      availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 180,
      durationAvailability: { 60: { availableCount: 3 }, 90: { availableCount: 0 } },
    });
    expect(preview.fitsSlot).toBe(false);
    expect(preview.effectiveDurationAfterAdd).toBe(90);

    const addonHtml = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(AddonCard, {
          formId: 'f',
          addon: COLD_DARK,
          isChecked: false,
          exceedsSlotWindow: false,
          tierSoldOutToday: true,
          upgradePreview: preview,
          maxSlotMinutes: 180,
          startTime: '10:00',
          onToggle: vi.fn(),
        })
      )
    );
    expect(addonHtml).toContain('No open 90m slots today');
    expect(addonHtml).not.toContain('180');

    const storefrontHtml = renderToStaticMarkup(
      React.createElement(StorefrontAddonCard, {
        addon: COLD_DARK,
        icon: null,
        isWorldBundle: false,
        hasSelectedAddons: false,
        preview,
        isBundledInActivePromo: false,
        maxAvailableMinutes: 180,
        selectedStartTime: '10:00',
        promoCopy: getUpgradePromoCopy('en'),
        onToggle: vi.fn(),
      })
    );
    expect(storefrontHtml).toContain('No open 90m slots today');
    expect(storefrontHtml).not.toContain('Exceeds 180m');
  });

  it('RouteIntentBanner renders nothing without route/adventure and renders banner with passed experiencesCopy', () => {
    const empty = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(RouteIntentBanner, {
          selectedRoute: undefined,
          requestedRoute: undefined,
          selectedAdventure: undefined,
          selectedRouteAddon: undefined,
          hasSelectedRouteAddon: false,
          isNoiseFreeBooking: false,
        })
      )
    );
    expect(empty).not.toContain('<section');

    const extremeRoute = WORLD_ROUTES_META.find((r) => r.id === 'route-extreme-airports')!;
    const extremeAddon = FLIGHT_ADDONS.find((a) => a.id === 'addon-extreme-airports')!;
    const rendered = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(RouteIntentBanner, {
          selectedRoute: extremeRoute,
          requestedRoute: undefined,
          experiencesCopy: EXPERIENCES_NAMESPACE_COPY.en,
          selectedRouteAddon: extremeAddon,
          hasSelectedRouteAddon: true,
          isNoiseFreeBooking: false,
        })
      )
    );
    expect(rendered).toContain('Extreme World Airports');
    expect(rendered).toContain('VQPR');
  });
});

describe('Round-16 audit fixes (#4, #8, #12, #18, #20b)', () => {
  it('#4: useWixCheckoutDraft rejects invalid pilot contact before calling createBirthdayPricingClaim', async () => {
    const createClaim = vi.fn(async () => ({ fieldId: 'f1', token: 't1' }));
    const captureDraft = (pilot: { pilotName: string; pilotEmail: string; pilotPhone: string }) => {
      let handle!: ReturnType<typeof useWixCheckoutDraft>;
      function Probe() {
        handle = useWixCheckoutDraft({
          packageId: 'pkg-captain-60',
          selectedDate: '2026-12-27',
          selectedSlot: SLOT_1000,
          ...pilot,
          notes: '',
          birthdayValue: '',
          createBirthdayPricingClaim: createClaim,
          messages: {
            errorSelectSlot: 'Select slot',
            paymentStartFailed: 'Failed',
            errorFullNameRequired: translations.he.booking.errorFullNameRequired,
            errorValidEmailRequired: translations.he.booking.errorValidEmailRequired,
            errorValidPhoneRequired: translations.he.booking.errorValidPhoneRequired,
          },
        });
        return null;
      }
      renderToStaticMarkup(React.createElement(Probe));
      return handle;
    };

    const badName = captureDraft({ pilotName: 'SingleName', pilotEmail: 'ada@example.com', pilotPhone: '0547773074' });
    const badNameErr = await badName.ensureDraft().catch((e: unknown) => e);
    expect(badNameErr).toBeInstanceOf(WixDraftPrepareError);
    expect((badNameErr as Error).message).toBe(translations.he.booking.errorFullNameRequired);

    const badEmail = captureDraft({ pilotName: 'Ada Lovelace', pilotEmail: 'not-an-email', pilotPhone: '0547773074' });
    const badEmailErr = await badEmail.ensureDraft().catch((e: unknown) => e);
    expect(badEmailErr).toBeInstanceOf(WixDraftPrepareError);
    expect((badEmailErr as Error).message).toBe(translations.he.booking.errorValidEmailRequired);

    const badPhone = captureDraft({ pilotName: 'Ada Lovelace', pilotEmail: 'ada@example.com', pilotPhone: '123' });
    const badPhoneErr = await badPhone.ensureDraft().catch((e: unknown) => e);
    expect(badPhoneErr).toBeInstanceOf(WixDraftPrepareError);
    expect((badPhoneErr as Error).message).toBe(translations.he.booking.errorValidPhoneRequired);

    expect(createClaim).not.toHaveBeenCalled();
  });

  it('#8: useBookingCheckout reports Crew Club blockedByOtherOffer (not birthday text) when only loyalty discount is applied', async () => {
    const setVoucherError = vi.fn();
    let captured!: ReturnType<typeof useBookingCheckout>;
    function Probe() {
      captured = useBookingCheckout({
        activePackage: CAPTAIN_60,
        selectedDate: '2026-12-27',
        selectedSlot: SLOT_1000,
        pilot: {
          pilotName: 'Ada Lovelace',
          setPilotName: vi.fn(),
          pilotEmail: 'ada@example.com',
          setPilotEmail: vi.fn(),
          pilotPhone: '0547773074',
          setPilotPhone: vi.fn(),
          notes: '',
          setNotes: vi.fn(),
        },
        selectedAddons: [],
        addons: FLIGHT_ADDONS,
        activeRequestedRoute: undefined,
        isWixSubscriptionRedemption: false,
        canUseWixNativeCheckout: true,
        requiresUnsupportedLocalCheckout: false,
        voucher: {
          canUseWixNativeCheckout: true,
          voucherCode: '',
          setVoucherCode: vi.fn(),
          voucherDiscount: 0,
          voucherError: '',
          setVoucherError,
          voucherSuccess: '',
          isVerifyingVoucher: false,
          wixCheckoutCodeKind: 'coupon',
          birthdayCouponBlocked: true,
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
          appliedCodeDisplay: '',
          appliedCodeLabel: '',
        },
        wixDraft: {
          draft: null,
          activeDraft: null,
          setDraft: vi.fn(),
          ensureDraft: vi.fn(),
        },
        wixSubscriptionCopy: WIX_SUBSCRIPTION_BOOKING_COPY.en,
        language: 'en',
        birthdayDiscountApplied: false,
        loyaltyDiscountApplied: true,
        copy: translations.en.booking,
        onSlotMissing: vi.fn(),
      });
      return null;
    }
    renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));

    await captured.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);

    expect(setVoucherError).toHaveBeenCalledWith(CREW_CLUB_MEMBER_COPY_EN.booking.blockedByOtherOffer);
    expect(setVoucherError).not.toHaveBeenCalledWith(translations.en.booking.wixBirthdayCouponNotCombinable);
  });

  it('#8: useBookingVoucher blocks coupons when loyaltyDiscountApplied is true without overloading birthdayDiscountApplied', () => {
    let captured!: ReturnType<typeof useBookingVoucher>;
    function Probe() {
      captured = useBookingVoucher({
        initialVoucherCode: '',
        isWixSubscriptionRedemption: false,
        canUseWixNativeCheckout: true,
        birthdayDiscountApplied: false,
        loyaltyDiscountApplied: true,
        pilotName: 'Ada Lovelace',
        pilotEmail: 'ada@example.com',
        pilotPhone: '0547773074',
        draft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: vi.fn() },
        copy: translations.en.booking,
      });
      return null;
    }
    renderToStaticMarkup(
      React.createElement(LanguageProvider, { initialLanguage: 'en', children: React.createElement(Probe) })
    );
    expect(captured.birthdayCouponBlocked).toBe(true);
  });

  it('#12: BlogConversionCta links general_booking to canonical captains-command-60 slug', () => {
    const heHtml = renderToStaticMarkup(React.createElement(BlogConversionCta, { target: 'general_booking', language: 'he' }));
    const enHtml = renderToStaticMarkup(React.createElement(BlogConversionCta, { target: 'general_booking', language: 'en' }));
    expect(heHtml).toContain('href="/book?package=captains-command-60"');
    expect(enHtml).toContain('href="/en/book?package=captains-command-60"');
    expect(heHtml).not.toContain('pkg-captain-60');
  });

  it('#18: STOREFRONT_EXPRESS_COPY covers all 7 locales cleanly and localizes StorefrontAddonCard', () => {
    const locales = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const;
    const unhyphenatedHe = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/;
    for (const lang of locales) {
      const c = STOREFRONT_EXPRESS_COPY[lang];
      expect(c.quickCombos).toHaveLength(3);
      const samples = [
        c.heroBadgePrimary,
        c.heroBadgeSecondary,
        c.heroSpecsPill,
        c.buyBoxTitle,
        c.vatAndInstructor,
        c.statusReady,
        c.expressManifestLegend,
        c.comboActiveReset,
        c.applyCombo('₪850'),
        c.noOpenDurationSlotsToday(90),
        c.needsDurationMaxSlot(90, 60),
        c.exceedsSlotWindow(60, '10:00'),
        c.extendsFlightBy(30),
        c.addToFlight,
        c.addedToFlight,
        ...c.quickCombos.flatMap((q) => [q.badge, q.title, q.subtitle]),
      ];
      for (const s of samples) {
        expect(s.trim().length).toBeGreaterThan(0);
        expect(s).not.toMatch(/\bwix\b|וויקס|ויקס|викс|ويكس/i);
        if (lang === 'ar') expect(s).not.toMatch(/[٠-٩]/);
        if (lang === 'he') expect(s).not.toMatch(unhyphenatedHe);
      }
    }

    const preview = previewAddonUpgrade({
      pkg: CAPTAIN_60,
      selectedAddonIds: [],
      candidateAddon: COLD_DARK,
      availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 180,
      durationAvailability: { 60: { availableCount: 3 }, 90: { availableCount: 2 } },
    });
    const heCardHtml = renderToStaticMarkup(
      React.createElement(StorefrontAddonCard, {
        addon: COLD_DARK,
        icon: null,
        isWorldBundle: false,
        hasSelectedAddons: false,
        preview,
        isBundledInActivePromo: false,
        maxAvailableMinutes: 180,
        selectedStartTime: '10:00',
        expressCopy: STOREFRONT_EXPRESS_COPY.he,
        promoCopy: getUpgradePromoCopy('he'),
        onToggle: vi.fn(),
      })
    );
    expect(heCardHtml).toContain('הוספה לטיסה');
    expect(heCardHtml).not.toContain('Add to Flight');
  });

  it('#20b: formatCrewDate formats valid ISO dates across locales with Western Latin digits in Arabic and never returns Invalid Date', () => {
    const arDate = formatCrewDate('2027-06-15T00:00:00Z', 'ar');
    expect(arDate).toMatch(/[0-9]/);
    expect(arDate).not.toMatch(/[٠-٩]/);
    expect(formatCrewDate('not-a-date', 'en')).not.toContain('Invalid Date');
  });

  it('#10: DateSlotStep gates sticky slot summary & Continue on !loadingSlots and matching date, and KantorovichCalendarScheduler hides yesterday count while loading', () => {
    const baseSchedule = {
      browserIsraelToday: '2026-12-26',
      calendarTodayYmd: '2026-12-26',
      selectedDate: '2026-12-28',
      setSelectedDate: vi.fn(),
      selectedSlot: SLOT_1000, // date is 2026-12-27 (stale previous date)
      setSelectedSlot: vi.fn(),
      slotAdjustment: null,
      scheduleDurationMinutes: 60,
      isSwitchingGrid: false,
      missionCompatibleSlots: [SLOT_1000],
      durationAvailability: { 60: { availableCount: 1, minPriceIls: 690 } },
      wixBookingsAuthoritative: true,
      loadingSlots: false,
      slotsLoadFailed: false,
      reloadSlots: vi.fn(),
      slotsState: 'ready' as const,
    };
    const manifest = {
      cleanPackageTitle: CAPTAIN_60.title,
      baseDurationMinutes: 60,
      addonsDurationMinutes: 0,
      totalDurationMinutes: 60,
      startTime: '10:00',
      effectiveEndTime: '11:00',
      maxAvailableMinutes: 180,
      basePriceIls: 690,
      addonsPriceIls: 0,
      subtotalIls: 690,
      discountIls: 0,
      totalIls: 690,
      selectedAddonItems: [],
    };
    const renderStep = (scheduleOverrides: Partial<typeof baseSchedule>) =>
      renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          { initialLanguage: 'en', children: null },
          React.createElement(DateSlotStep, {
            schedule: { ...baseSchedule, ...scheduleOverrides },
            selectedPackage: CAPTAIN_60,
            packages: [CAPTAIN_60],
            onSelectPackage: vi.fn(),
            manifest,
            isNoiseFreeBooking: false,
            onContinue: vi.fn(),
          })
        )
      );

    // Stale date on selectedSlot disables Continue and hides sticky summary
    const staleDateHtml = renderStep({ selectedDate: '2026-12-28', loadingSlots: false });
    expect(staleDateHtml).toContain(translations.en.booking.errorSelectSlot);
    expect(staleDateHtml).toMatch(/<button[^>]*disabled=""[^>]*><span>Continue to Add-ons/);

    // Loading state disables Continue even when date matches
    const loadingHtml = renderStep({ selectedDate: '2026-12-27', loadingSlots: true });
    expect(loadingHtml).toContain(translations.en.booking.errorSelectSlot);
    expect(loadingHtml).toMatch(/<button[^>]*disabled=""[^>]*><span>Continue to Add-ons/);

    // Valid matching slot when loaded enables Continue and displays time window
    const readyHtml = renderStep({ selectedDate: '2026-12-27', loadingSlots: false });
    expect(readyHtml).toContain('10:00–11:00');
    expect(readyHtml).not.toMatch(/<button[^>]*disabled=""[^>]*><span>Continue to Add-ons/);

    // KantorovichCalendarScheduler hides non-zero open slot count while loading
    const loadingSchedulerHtml = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(KantorovichCalendarScheduler, {
          selectedDate: '2026-12-28',
          calendarTodayYmd: '2026-12-26',
          onSelectDate: vi.fn(),
          selectedPackage: CAPTAIN_60,
          packages: [CAPTAIN_60],
          onSelectPackage: vi.fn(),
          slots: [SLOT_1000],
          selectedSlot: SLOT_1000,
          onSelectSlot: vi.fn(),
          durationAvailability: { 60: { availableCount: 1, minPriceIls: 690 } },
          loading: true,
        })
      )
    );
    expect(loadingSchedulerHtml).not.toContain('1 slot open');
  });
});
