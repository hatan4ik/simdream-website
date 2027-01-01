import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { createFakeEventTarget, withMockedReact } from './_support/react-hook-harness';
import BookLayout from '@/app/(public)/book/layout';
import { AddonCard } from '@/components/booking/AddonCard';
import { DateSlotStep } from '@/components/booking/DateSlotStep';
import { RouteIntentBanner } from '@/components/booking/RouteIntentBanner';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import { ServerIsraelTodayProvider, useServerBirthdayPricingEnabled } from '@/components/booking/ServerIsraelToday';
import { useBookingBirthday } from '@/components/booking/hooks/use-booking-birthday';
import { useBookingCheckout } from '@/components/booking/hooks/use-booking-checkout';
import { useBookingVoucher } from '@/components/booking/hooks/use-booking-voucher';
import { useWixCheckoutDraft } from '@/components/booking/hooks/use-wix-checkout-draft';
import { BlogConversionCta } from '@/components/blog/BlogConversionCta';
import { formatCrewDate } from '@/components/crew-club/format-crew-date';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { AuthProvider } from '@/lib/auth/auth-context';
import { getUpgradePromoCopy, WixDraftPrepareError } from '@/lib/booking/client';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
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
  id: 'slot-1000', date: '2026-12-27', startTime: '10:00', endTime: '11:00', reservedEndTime: '11:00',
  durationMinutes: 60, totalReservedMinutes: 60, available: true, blockPeriod: 'morning' as const,
  blockLabel: 'Wix availability', isPrimeTime: false, dynamicPriceIls: 690, basePriceIls: 690,
  yieldPerMinIls: 11.5, disabledReason: null, maxAvailableMinutes: 180,
};

type CheckoutArgs = Parameters<typeof useBookingCheckout>[0];
const makeVoucherState = (overrides: Partial<CheckoutArgs['voucher']> = {}): CheckoutArgs['voucher'] => ({
  canUseWixNativeCheckout: true, voucherCode: '', setVoucherCode: vi.fn(), voucherDiscount: 0,
  voucherError: '', setVoucherError: vi.fn(), voucherSuccess: '', mismatchPackageId: null,
  clearMismatch: vi.fn(), isGiftCertificateReady: false, applyGiftCertificateForCheckout: vi.fn().mockResolvedValue(null),
  preservedCouponCode: null, reapplyCouponForCheckout: vi.fn().mockResolvedValue(null), preserveCouponForRetry: vi.fn(),
  isVerifyingVoucher: false,
  wixCheckoutCodeKind: 'coupon', birthdayCouponBlocked: false, selectCodeKind: vi.fn(),
  verifyVoucher: vi.fn(), removeVoucher: vi.fn(), isCouponApplied: false, appliedCouponCode: undefined,
  appliedCouponDiscountIls: 0, appliedCouponPercentageOff: undefined, isNativeGiftCardApplied: false,
  appliedGiftCardCode: undefined, appliedGiftCardCreditIls: 0, canAddAnotherCode: true,
  appliedCodeDisplay: '', appliedCodeLabel: '',
  ...overrides,
});

function captureCheckout(overrides: Partial<CheckoutArgs> = {}) {
  let captured!: ReturnType<typeof useBookingCheckout>;
  const stale = { inputKey: 'k1', cartId: 'stale-cart', totalIls: 690 };
  const args: CheckoutArgs = {
    activePackage: CAPTAIN_60, selectedDate: '2026-12-27', selectedSlot: SLOT_1000,
    pilot: {
      pilotName: 'Ada Lovelace', setPilotName: vi.fn(), pilotEmail: 'ada@example.com',
      setPilotEmail: vi.fn(), pilotPhone: '0547773074', setPilotPhone: vi.fn(), notes: '', setNotes: vi.fn(),
    },
    selectedAddons: [], addons: FLIGHT_ADDONS, activeRequestedRoute: undefined,
    isWixSubscriptionRedemption: false, canUseWixNativeCheckout: true, requiresUnsupportedLocalCheckout: false,
    voucher: makeVoucherState(),
    wixDraft: { draft: stale, activeDraft: stale, setDraft: vi.fn(), ensureDraft: vi.fn(async () => stale) },
    wixSubscriptionCopy: WIX_SUBSCRIPTION_BOOKING_COPY.en, language: 'en', copy: translations.en.booking, onSlotMissing: vi.fn(),
    ...overrides,
  };
  function Probe() { captured = useBookingCheckout(args); return null; }
  renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));
  return captured;
}

const renderInEn = (node: React.ReactNode) =>
  renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: 'en', children: node }));

const NON_STACKING_CASES = [
  [{ birthdayDiscountApplied: true, loyaltyDiscountApplied: false }, translations.en.booking.wixBirthdayCouponNotCombinable],
  [{ birthdayDiscountApplied: false, loyaltyDiscountApplied: true }, CREW_CLUB_MEMBER_COPY.en.booking.blockedByOtherOffer],
] as const;

const makeFakeWindow = () => ({
  location: { origin: 'https://simdream.test', href: 'https://simdream.test/subscriptions', assign: vi.fn() },
  sessionStorage: { getItem: vi.fn(() => '{}'), removeItem: vi.fn() },
  addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  connectionMock.mockClear();
});

describe('useBookingCheckout draft & auth session recovery', () => {
  it.each([
    { name: 'clears cached draft on non-offline 404', err: new WixBookingCheckoutClientError('Cart expired', 404), clearsDraft: true, clearsAuth: false },
    { name: 'clears draft and stale Wix member session on 401', err: new WixBookingCheckoutClientError('Unauthorized', 401), clearsDraft: true, clearsAuth: true },
    { name: 'preserves cached draft on offline TypeError', err: new TypeError('Failed to fetch'), clearsDraft: false, clearsAuth: false },
  ])('$name', async ({ err, clearsDraft, clearsAuth }) => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { assign: vi.fn() } });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    const clearSessionSpy = vi.spyOn(memberClientConfig, 'clearUnauthorizedWixSession').mockResolvedValue(undefined);
    vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockRejectedValueOnce(err);
    const setDraft = vi.fn();
    const stale = { inputKey: 'k1', cartId: 'stale-cart', totalIls: 690 };
    const checkout = captureCheckout({ wixDraft: { draft: stale, activeDraft: stale, setDraft, ensureDraft: vi.fn(async () => stale) } });

    await checkout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);

    if (clearsDraft) expect(setDraft).toHaveBeenCalledWith(null);
    else expect(setDraft).not.toHaveBeenCalled();
    expect(clearSessionSpy).toHaveBeenCalledTimes(clearsAuth ? 1 : 0);
  });

  it('auto-reapplies a preserved coupon on a fresh cart after draft invalidation, aborts if ineligible, blocks stacking, and preserves on retry', async () => {
    const assignSpy = vi.fn();
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { assign: assignSpy }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    const urlSpy = vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockResolvedValue({ checkoutUrl: 'https://pay.wix.test/coupon-ok' });
    const freshDraft = { inputKey: 'k2', cartId: 'cart-2', totalIls: 850 };
    const discountedDraft = { ...freshDraft, couponId: 'cpn-100', couponCode: '100-off', couponDiscountIls: 850, totalIls: 0 };

    // 1. Preserved coupon (e.g. applied before entering Date of Birth) auto-reapplies onto Cart #2 and passes to hosted checkout
    const reapplyOk = vi.fn().mockResolvedValue(discountedDraft);
    const okCheckout = captureCheckout({
      voucher: makeVoucherState({ voucherCode: '100-off', preservedCouponCode: '100-off', reapplyCouponForCheckout: reapplyOk }),
      wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: vi.fn(async () => freshDraft) },
    });
    await okCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(reapplyOk).toHaveBeenCalledWith(freshDraft, '100-off');
    expect(urlSpy).toHaveBeenCalledWith(expect.anything(), 'cart-2', 'en');
    expect(assignSpy).toHaveBeenCalledWith('https://pay.wix.test/coupon-ok');

    // 2. If the updated booking is no longer eligible (e.g. switched under minimum), abort before opening hosted checkout
    urlSpy.mockClear();
    const reapplyFail = vi.fn().mockResolvedValue(null);
    const failCheckout = captureCheckout({
      voucher: makeVoucherState({ voucherCode: '100-off', preservedCouponCode: '100-off', reapplyCouponForCheckout: reapplyFail }),
      wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: vi.fn(async () => freshDraft) },
    });
    await failCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(reapplyFail).toHaveBeenCalledWith(freshDraft, '100-off');
    expect(urlSpy).not.toHaveBeenCalled();

    // 3. Brand-new unapplied promo code (not preserved, not SDGC-*) still asks user to Apply first
    const setVoucherError = vi.fn();
    const ensureFresh = vi.fn(async () => freshDraft);
    const unappliedCheckout = captureCheckout({
      voucher: makeVoucherState({ voucherCode: '15-OFF', preservedCouponCode: null, setVoucherError }),
      wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: ensureFresh },
    });
    await unappliedCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(setVoucherError).toHaveBeenCalledWith(translations.en.booking.wixCouponApplyFirst);
    expect(ensureFresh).not.toHaveBeenCalled();

    // 4. Non-stacking: Birthday or Loyalty active blocks a preserved coupon before creating a cart
    for (const [offerFlags, expectedMsg] of NON_STACKING_CASES) {
      const errSpy = vi.fn();
      const reapplySpy = vi.fn();
      const blocked = captureCheckout({
        ...offerFlags,
        voucher: makeVoucherState({
          voucherCode: '100-off',
          preservedCouponCode: '100-off',
          wixCheckoutCodeKind: 'gift-card',
          setVoucherError: errSpy,
          reapplyCouponForCheckout: reapplySpy,
        }),
        wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: ensureFresh },
      });
      await blocked.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      expect(errSpy).toHaveBeenCalledWith(expectedMsg);
      expect(ensureFresh).not.toHaveBeenCalled();
      expect(reapplySpy).not.toHaveBeenCalled();
    }

    // 5. Transient checkout URL failure on a discounted cart preserves the coupon before clearing the stale draft
    urlSpy.mockRejectedValueOnce(new WixBookingCheckoutClientError('Cart expired', 404));
    const preserveSpy = vi.fn();
    const setDraftSpy = vi.fn();
    const retryCheckout = captureCheckout({
      voucher: makeVoucherState({ preserveCouponForRetry: preserveSpy }),
      wixDraft: { draft: discountedDraft, activeDraft: discountedDraft, setDraft: setDraftSpy, ensureDraft: vi.fn(async () => discountedDraft) },
    });
    await retryCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(preserveSpy).toHaveBeenCalledWith('100-off');
    expect(setDraftSpy).toHaveBeenCalledWith(null);
  });

  it('auto-applies prefilled SDGC-* gift certificate codes on submit and aborts cleanly if ineligible', async () => {
    const assignSpy = vi.fn();
    vi.stubGlobal('window', { location: { assign: assignSpy }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
    const urlSpy = vi.spyOn(checkoutClient, 'getWixBookingCheckoutUrl').mockResolvedValue({ checkoutUrl: 'https://pay.wix.test/zero-shekel' });
    const draft = { inputKey: 'k1', cartId: 'cart-1', totalIls: 690 };
    const discountedDraft = { ...draft, couponId: 'cpn-1', couponCode: 'SDGC-60-A7K3M9Q2', couponDiscountIls: 690, totalIls: 0 };

    // Eligible: applies automatically and opens hosted checkout
    const applyOk = vi.fn().mockResolvedValue(discountedDraft);
    const okCheckout = captureCheckout({
      voucher: makeVoucherState({ voucherCode: 'SDGC-60-A7K3M9Q2', applyGiftCertificateForCheckout: applyOk }),
      wixDraft: { draft, activeDraft: draft, setDraft: vi.fn(), ensureDraft: vi.fn(async () => draft) },
    });
    await okCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(applyOk).toHaveBeenCalledWith(draft, 'SDGC-60-A7K3M9Q2');
    expect(urlSpy).toHaveBeenCalledTimes(1);
    expect(assignSpy).toHaveBeenCalledWith('https://pay.wix.test/zero-shekel');

    // Ineligible / wrong duration: stops cleanly without charging full price
    urlSpy.mockClear();
    const applyFail = vi.fn().mockResolvedValue(null);
    const failCheckout = captureCheckout({
      voucher: makeVoucherState({ voucherCode: 'SDGC-90-WRONGDUR', applyGiftCertificateForCheckout: applyFail }),
      wixDraft: { draft, activeDraft: draft, setDraft: vi.fn(), ensureDraft: vi.fn(async () => draft) },
    });
    await failCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(applyFail).toHaveBeenCalledWith(draft, 'SDGC-90-WRONGDUR');
    expect(urlSpy).not.toHaveBeenCalled();

    // Non-stacking: unapplied SDGC-* code MUST be blocked when Birthday or Loyalty is active even on the Gift Card tab
    for (const [offerFlags, expectedMsg] of [
      [{ birthdayDiscountApplied: true, loyaltyDiscountApplied: false }, translations.en.booking.wixBirthdayCouponNotCombinable],
      [{ birthdayDiscountApplied: false, loyaltyDiscountApplied: true }, CREW_CLUB_MEMBER_COPY.en.booking.blockedByOtherOffer],
    ] as const) {
      const setVoucherError = vi.fn();
      const applyCertSpy = vi.fn();
      const ensureDraftSpy = vi.fn(async () => draft);
      const blockedCheckout = captureCheckout({
        ...offerFlags,
        voucher: makeVoucherState({
          voucherCode: 'SDGC-60-A7K3M9Q2',
          wixCheckoutCodeKind: 'gift-card',
          setVoucherError,
          applyGiftCertificateForCheckout: applyCertSpy,
        }),
        wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: ensureDraftSpy },
      });
      await blockedCheckout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      expect(setVoucherError).toHaveBeenCalledWith(expectedMsg);
      expect(ensureDraftSpy).not.toHaveBeenCalled();
      expect(applyCertSpy).not.toHaveBeenCalled();
    }
  });
});

describe('BookLayout & useBookingBirthday synchronous capability propagation', () => {
  it('passes birthdayDiscountEnabled=true from BookLayout when provider env is configured', async () => {
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '11111111-1111-4111-8111-111111111111');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', '22222222-2222-4222-8222-222222222222');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '0'.repeat(32));
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----');

    const Probe = () => React.createElement('span', null, String(useServerBirthdayPricingEnabled()));
    expect(renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }))).toBe('<span>true</span>');
  });

  it.each([
    ['inside ServerIsraelTodayProvider(true)', true, 'wix-pricing'],
    ['outside ServerIsraelTodayProvider (fail-closed)', false, 'wix'],
  ] as const)('resolves birthday mode synchronously %s -> %s', (_label, withProvider, expectedMode) => {
    const fetchStub = stubFetchRoutes([]);
    let mode = '';
    function Probe() {
      mode = useBookingBirthday({
        packageId: 'pkg-captain-60', flightDate: '2026-12-27', subtotalIls: 690,
        wixAuthoritative: true, canUseWixNativeCheckout: true, isWixSubscriptionRedemption: false,
      }).mode;
      return null;
    }
    const inner = withProvider
      ? React.createElement(ServerIsraelTodayProvider, { value: '2026-12-26', birthdayDiscountEnabled: true, children: React.createElement(Probe) })
      : React.createElement(Probe);
    renderInEn(inner);
    expect(mode).toBe(expectedMode);
    expect(fetchStub.spy).not.toHaveBeenCalled();
  });
});

describe('useSubscriptionCheckout auth retry discipline', () => {
  function setupSubscriptionTest(memberStatus: number, secondFetchResponse?: Response) {
    const fakeWindow = makeFakeWindow();
    vi.stubGlobal('window', fakeWindow);
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    vi.spyOn(memberClientConfig, 'hasStoredWixMemberSession').mockReturnValue(true);
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({
      auth: { loggedIn: () => true, setTokens: vi.fn() },
      fetchWithAuth: vi.fn().mockResolvedValueOnce(new Response('err', { status: memberStatus })),
    } as never);
    const outcomes: Response[] = [Response.json({ wixMemberCheckout: true, wixPlanId: 'plan-1' })];
    if (secondFetchResponse) outcomes.push(secondFetchResponse);
    const fetchMock = stubFetchSequence(outcomes).spy;
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    let hook!: ReturnType<typeof useSubscriptionCheckout>;
    function Probe() { hook = useSubscriptionCheckout(); return null; }
    renderInEn(React.createElement(Probe));
    return { fakeWindow, notifySpy, fetchMock, hook };
  }

  it('blocks checkout when mandatory consent is unchecked', async () => {
    const { fetchMock, hook } = setupSubscriptionTest(200);
    await hook.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never downgrades a signed-in member to anonymous checkout on a transient 500 error', async () => {
    const { fakeWindow, notifySpy, fetchMock, hook } = setupSubscriptionTest(500);
    hook.consent.setRules(true);
    await hook.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(notifySpy).not.toHaveBeenCalled();
    expect(fakeWindow.location.href).toContain('/contact?subject=subscription&plan=flight-foundations-5x60');
  });

  it('clears session, notifies auth state, and retries anonymous hosted checkout on 401', async () => {
    const { fakeWindow, notifySpy, fetchMock, hook } = setupSubscriptionTest(
      401,
      Response.json({ checkoutUrl: 'https://pay.wix.test/plan-hosted' })
    );
    hook.consent.setRules(true);
    await hook.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body ?? '{}'))).toMatchObject({ wixMemberCheckout: false });
    expect(fakeWindow.location.href).toBe('https://pay.wix.test/plan-hosted');
  });

  it('prevents concurrent double-submit via inFlightRef and resets lock on bfcache pageshow', async () => {
    const target = createFakeEventTarget<{ persisted?: boolean }>();
    const fakeWindow = { ...makeFakeWindow(), addEventListener: target.addEventListener, removeEventListener: target.removeEventListener };
    vi.stubGlobal('window', fakeWindow);
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(false);
    vi.spyOn(memberClientConfig, 'hasStoredWixMemberSession').mockReturnValue(false);
    let resolveCheckout!: (res: Response) => void;
    const fetchStub = stubFetchSequence([
      () => new Promise<Response>((resolve) => { resolveCheckout = resolve; }),
      Response.json({ checkoutUrl: 'https://pay.wix.test/plan-after-bfcache' }),
    ]);

    await withMockedReact(async ({ harness, mountEffects }) => {
      vi.doMock('@/lib/i18n/language-context', () => ({ useLanguage: () => ({ language: 'en' }) }));
      vi.doMock('@/components/booking/hooks', () => ({
        useBookingConsent: () => ({ validate: () => false }),
      }));
      vi.doMock('@/lib/wix/member-client-config', () => ({
        isWixBrowserClientConfigured: () => false,
        hasStoredWixMemberSession: () => false,
      }));
      const { useSubscriptionCheckout: useHook } = await import('@/components/subscriptions/useSubscriptionCheckout');
      harness.beginRender();
      const sub = useHook();
      mountEffects();

      const first = sub.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
      const second = sub.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
      expect(fetchStub.spy).toHaveBeenCalledTimes(1);
      resolveCheckout(Response.json({ checkoutUrl: 'https://pay.wix.test/plan-1' }));
      await Promise.all([first, second]);

      target.dispatch('pageshow', { persisted: true });
      await sub.buySubscription({ id: 'flight-foundations-5x60', audience: 'consumer' });
      expect(fetchStub.spy).toHaveBeenCalledTimes(2);
      expect(fakeWindow.location.href).toBe('https://pay.wix.test/plan-after-bfcache');
    }, { unmock: ['@/lib/i18n/language-context', '@/components/booking/hooks', '@/lib/wix/member-client-config'] });
  });
});

describe('Booking UI component invariants (AddonCard, StorefrontAddonCard, RouteIntentBanner)', () => {
  it('renders tierSoldOutToday instead of contradictory max-slot text when 90m tier is sold out on a 180m window', () => {
    const preview = previewAddonUpgrade({
      pkg: CAPTAIN_60, selectedAddonIds: [], candidateAddon: COLD_DARK, availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 180, durationAvailability: { 60: { availableCount: 3 }, 90: { availableCount: 0 } },
    });
    expect(preview).toMatchObject({ fitsSlot: false, effectiveDurationAfterAdd: 90 });

    const addonHtml = renderInEn(
      React.createElement(AddonCard, {
        formId: 'f', addon: COLD_DARK, isChecked: false, exceedsSlotWindow: false,
        tierSoldOutToday: true, upgradePreview: preview, maxSlotMinutes: 180, startTime: '10:00', onToggle: vi.fn(),
      })
    );
    expect(addonHtml).toContain('No open 90-min times today');
    expect(addonHtml).not.toContain('180');

    const storefrontHtml = renderToStaticMarkup(
      React.createElement(AddonCard, {
        variant: 'storefront',
        addon: COLD_DARK, icon: null, isWorldBundle: false, hasSelectedAddons: false, preview,
        isBundledInActivePromo: false, maxAvailableMinutes: 180, selectedStartTime: '10:00',
        expressCopy: STOREFRONT_EXPRESS_COPY.en, promoCopy: getUpgradePromoCopy('en'), onToggle: vi.fn(),
      })
    );
    expect(storefrontHtml).toContain('No open 90-min times today');
    expect(storefrontHtml).not.toContain('Exceeds 180m');
  });

  it('RouteIntentBanner renders nothing without route/adventure and renders banner with passed experiencesCopy', () => {
    const empty = renderInEn(
      React.createElement(RouteIntentBanner, {
        selectedRoute: undefined, requestedRoute: undefined, selectedAdventure: undefined,
        selectedRouteAddon: undefined, hasSelectedRouteAddon: false, isNoiseFreeBooking: false,
      })
    );
    expect(empty).not.toContain('<section');

    const rendered = renderInEn(
      React.createElement(RouteIntentBanner, {
        selectedRoute: WORLD_ROUTES_META.find((r) => r.id === 'route-extreme-airports')!,
        requestedRoute: undefined,
        experiencesCopy: EXPERIENCES_NAMESPACE_COPY.en,
        selectedRouteAddon: FLIGHT_ADDONS.find((a) => a.id === 'addon-extreme-airports')!,
        hasSelectedRouteAddon: true,
        isNoiseFreeBooking: false,
      })
    );
    expect(rendered).toContain('Extreme World Airports');
    expect(rendered).toContain('VQPR');
  });
});

describe('Round-16 audit fixes (#4, #8, #10, #12, #18, #20b)', () => {
  it.each([
    ['single-word name', { pilotName: 'SingleName', pilotEmail: 'ada@example.com', pilotPhone: '0547773074' }, translations.he.booking.errorFullNameRequired],
    ['invalid email', { pilotName: 'Ada Lovelace', pilotEmail: 'not-an-email', pilotPhone: '0547773074' }, translations.he.booking.errorValidEmailRequired],
    ['short phone', { pilotName: 'Ada Lovelace', pilotEmail: 'ada@example.com', pilotPhone: '123' }, translations.he.booking.errorValidPhoneRequired],
  ])('#4: useWixCheckoutDraft rejects %s before calling createBirthdayPricingClaim', async (_label, pilot, expectedMsg) => {
    const createClaim = vi.fn(async () => ({ fieldId: 'f1', token: 't1' }));
    let handle!: ReturnType<typeof useWixCheckoutDraft>;
    function Probe() {
      handle = useWixCheckoutDraft({
        packageId: 'pkg-captain-60', selectedDate: '2026-12-27', selectedSlot: SLOT_1000, ...pilot,
        notes: '', birthdayValue: '', createBirthdayPricingClaim: createClaim,
        messages: {
          errorSelectSlot: 'Select slot', paymentStartFailed: 'Failed',
          errorFullNameRequired: translations.he.booking.errorFullNameRequired,
          errorValidEmailRequired: translations.he.booking.errorValidEmailRequired,
          errorValidPhoneRequired: translations.he.booking.errorValidPhoneRequired,
        },
      });
      return null;
    }
    renderToStaticMarkup(React.createElement(Probe));
    const err = await handle.ensureDraft().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(WixDraftPrepareError);
    expect((err as Error).message).toBe(expectedMsg);
    expect(createClaim).not.toHaveBeenCalled();
  });

  it('#8: reports Crew Club blockedByOtherOffer and blocks coupons when loyaltyDiscountApplied is true', async () => {
    const setVoucherError = vi.fn();
    const checkout = captureCheckout({
      voucher: makeVoucherState({ setVoucherError, birthdayCouponBlocked: true, canAddAnotherCode: false }),
      wixDraft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: vi.fn() },
      birthdayDiscountApplied: false,
      loyaltyDiscountApplied: true,
    });
    await checkout.handleCompleteBooking({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    expect(setVoucherError).toHaveBeenCalledWith(CREW_CLUB_MEMBER_COPY.en.booking.blockedByOtherOffer);
    expect(setVoucherError).not.toHaveBeenCalledWith(translations.en.booking.wixBirthdayCouponNotCombinable);

    let voucher!: ReturnType<typeof useBookingVoucher>;
    function VoucherProbe() {
      voucher = useBookingVoucher({
        initialVoucherCode: '', isWixSubscriptionRedemption: false, canUseWixNativeCheckout: true,
        birthdayDiscountApplied: false, loyaltyDiscountApplied: true,
        pilotName: 'Ada Lovelace', pilotEmail: 'ada@example.com', pilotPhone: '0547773074',
        draft: { draft: null, activeDraft: null, setDraft: vi.fn(), ensureDraft: vi.fn() },
        copy: translations.en.booking,
      });
      return null;
    }
    renderInEn(React.createElement(VoucherProbe));
    expect(voucher.birthdayCouponBlocked).toBe(true);
  });

  it('#12 & #20b: BlogConversionCta uses canonical slug and formatCrewDate uses Western Arabic digits safely', () => {
    const heHtml = renderToStaticMarkup(React.createElement(BlogConversionCta, { target: 'general_booking', language: 'he' }));
    const enHtml = renderToStaticMarkup(React.createElement(BlogConversionCta, { target: 'general_booking', language: 'en' }));
    expect(heHtml).toContain('href="/book?package=captains-command-60"');
    expect(enHtml).toContain('href="/en/book?package=captains-command-60"');
    expect(heHtml).not.toContain('pkg-captain-60');

    const arDate = formatCrewDate('2027-06-15T00:00:00Z', 'ar');
    expect(arDate).toMatch(/[0-9]/);
    expect(arDate).not.toMatch(/[٠-٩]/);
    expect(formatCrewDate('not-a-date', 'en')).not.toContain('Invalid Date');
  });

  it('#18: STOREFRONT_EXPRESS_COPY covers all 7 locales cleanly and localizes StorefrontAddonCard', () => {
    const unhyphenatedHe = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/;
    for (const lang of ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const) {
      const c = STOREFRONT_EXPRESS_COPY[lang];
      expect(c.quickCombos).toHaveLength(3);
      const samples = [
        c.heroBadgePrimary, c.heroBadgeSecondary, c.heroSpecsPill, c.buyBoxTitle, c.vatAndInstructor,
        c.statusReady, c.expressManifestLegend, c.comboActiveReset, c.applyCombo('₪850'),
        c.noOpenDurationSlotsToday(90), c.needsDurationMaxSlot(90, 60), c.exceedsSlotWindow(60, '10:00'),
        c.extendsFlightBy(30), c.addToFlight, c.addedToFlight,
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
      pkg: CAPTAIN_60, selectedAddonIds: [], candidateAddon: COLD_DARK, availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 180, durationAvailability: { 60: { availableCount: 3 }, 90: { availableCount: 2 } },
    });
    const heCardHtml = renderToStaticMarkup(
      React.createElement(AddonCard, {
        variant: 'storefront',
        addon: COLD_DARK, icon: null, isWorldBundle: false, hasSelectedAddons: false, preview,
        isBundledInActivePromo: false, maxAvailableMinutes: 180, selectedStartTime: '10:00',
        expressCopy: STOREFRONT_EXPRESS_COPY.he, promoCopy: getUpgradePromoCopy('he'), onToggle: vi.fn(),
      })
    );
    expect(heCardHtml).toContain('הוספה לטיסה');
    expect(heCardHtml).not.toContain('Add to Flight');
  });

  it('#10: DateSlotStep gates Continue on !loadingSlots & matching date, and KantorovichCalendarScheduler hides stale counts while loading', () => {
    const baseSchedule = {
      browserIsraelToday: '2026-12-26', calendarTodayYmd: '2026-12-26', selectedDate: '2026-12-28',
      setSelectedDate: vi.fn(), selectedSlot: SLOT_1000, setSelectedSlot: vi.fn(), slotAdjustment: null,
      scheduleDurationMinutes: 60, isSwitchingGrid: false, missionCompatibleSlots: [SLOT_1000],
      durationAvailability: { 60: { availableCount: 1, minPriceIls: 690 } }, wixBookingsAuthoritative: true,
      loadingSlots: false, slotsLoadFailed: false, reloadSlots: vi.fn(), slotsState: 'ready' as const,
    };
    const manifest = {
      cleanPackageTitle: CAPTAIN_60.title, baseDurationMinutes: 60, addonsDurationMinutes: 0, totalDurationMinutes: 60,
      startTime: '10:00', effectiveEndTime: '11:00', maxAvailableMinutes: 180, basePriceIls: 690,
      addonsPriceIls: 0, subtotalIls: 690, discountIls: 0, totalIls: 690, selectedAddonItems: [],
    };
    const renderStep = (overrides: Partial<typeof baseSchedule>) =>
      renderInEn(
        React.createElement(DateSlotStep, {
          schedule: { ...baseSchedule, ...overrides }, selectedPackage: CAPTAIN_60, packages: [CAPTAIN_60],
          onSelectPackage: vi.fn(), manifest, isNoiseFreeBooking: false, onContinue: vi.fn(),
        })
      );

    for (const [overrides, expectedText, expectDisabled] of [
      [{ selectedDate: '2026-12-28', loadingSlots: false }, translations.en.booking.errorSelectSlot, true],
      [{ selectedDate: '2026-12-27', loadingSlots: true }, translations.en.booking.errorSelectSlot, true],
      [{ selectedDate: '2026-12-27', loadingSlots: false }, '10:00–11:00', false],
    ] as const) {
      const html = renderStep(overrides);
      expect(html).toContain(expectedText);
      const disabledBtn = /<button[^>]*disabled=""[^>]*><span>Continue to Add-ons/;
      if (expectDisabled) expect(html).toMatch(disabledBtn);
      else expect(html).not.toMatch(disabledBtn);
    }

    const loadingSchedulerHtml = renderInEn(
      React.createElement(KantorovichCalendarScheduler, {
        selectedDate: '2026-12-28', calendarTodayYmd: '2026-12-26', onSelectDate: vi.fn(),
        selectedPackage: CAPTAIN_60, packages: [CAPTAIN_60], onSelectPackage: vi.fn(),
        slots: [SLOT_1000], selectedSlot: SLOT_1000, onSelectSlot: vi.fn(),
        durationAvailability: { 60: { availableCount: 1, minPriceIls: 690 } }, loading: true,
      })
    );
    expect(loadingSchedulerHtml).not.toContain('1 slot open');
  });

  it('exercises real useBookingVoucher (offer guard, SDGC auto-apply, mismatch switch & error) and useNativeModal drag-release safety', async () => {
    const applyCouponMock = vi.fn();
    const applyGiftCardMock = vi.fn();
    const removeCodeMock = vi.fn();

    await withMockedReact(async ({ harness: h }) => {
      vi.doMock('@/lib/i18n/use-namespace-copy', () => ({
        useNamespaceCopy: () => CREW_CLUB_MEMBER_COPY.en,
      }));
      vi.doMock('@/lib/booking/client', async () => {
        const actual = await vi.importActual<typeof import('@/lib/booking/client')>('@/lib/booking/client');
        return { ...actual, applyCouponToDraft: applyCouponMock, applyGiftCardToDraft: applyGiftCardMock, removeAppliedCodeFromDraft: removeCodeMock };
      });

      const { useBookingVoucher: realUseBookingVoucher } = await import('@/components/booking/hooks/use-booking-voucher');
      const { useNativeModal: realUseNativeModal } = await import('@/lib/ui/use-native-modal');

      const baseDraft = { inputKey: 'k1', cartId: 'cart-v1', totalIls: 690 };
      const setDraft = vi.fn();
      const renderVoucher = (overrides: Partial<Parameters<typeof realUseBookingVoucher>[0]> = {}) => {
        h.beginRender();
        const res = realUseBookingVoucher({
          initialVoucherCode: 'SDGC-60-A7K3M9Q2',
          activePackageId: 'pkg-captain-60',
          isWixSubscriptionRedemption: false,
          canUseWixNativeCheckout: true,
          birthdayDiscountApplied: false,
          loyaltyDiscountApplied: false,
          pilotName: 'Ada Lovelace',
          pilotEmail: 'ada@example.com',
          pilotPhone: '0547773074',
          draft: { draft: baseDraft, activeDraft: baseDraft, setDraft, ensureDraft: vi.fn(async () => baseDraft) },
          copy: translations.en.booking,
          ...overrides,
        });
        h.flushChangedEffects();
        return res;
      };
      const resetHarness = () => { h.reset(); h.active = true; };

      // 1. Defense-in-depth guard: applyGiftCertificateForCheckout returns null when Birthday/Loyalty offer is active
      const blocked = renderVoucher({ birthdayDiscountApplied: true });
      await expect(blocked.applyGiftCertificateForCheckout(baseDraft, 'SDGC-60-A7K3M9Q2')).resolves.toBeNull();
      expect(applyCouponMock).not.toHaveBeenCalled();

      // 2. Auto-apply happy path
      resetHarness();
      const appliedDraft = { ...baseDraft, couponId: 'cpn-ok', couponCode: 'SDGC-60-A7K3M9Q2', couponDiscountIls: 690, totalIls: 0 };
      applyCouponMock.mockResolvedValueOnce({ kind: 'applied', draft: appliedDraft, discountIls: 690, percentageOff: 100, totalIls: 0 });
      const okHook = renderVoucher();
      await expect(okHook.applyGiftCertificateForCheckout(baseDraft, 'SDGC-60-A7K3M9Q2')).resolves.toEqual(appliedDraft);
      expect(renderVoucher().voucherDiscount).toBe(690);

      // 3. Wrong duration mismatch sets mismatchPackageId so UI can offer 1-click package switch
      applyCouponMock.mockResolvedValueOnce({ kind: 'not-eligible', draft: baseDraft });
      await expect(renderVoucher().applyGiftCertificateForCheckout(baseDraft, 'SDGC-90-WRONGDUR')).resolves.toBeNull();
      const afterMismatch = renderVoucher();
      expect(afterMismatch.mismatchPackageId).toBe('pkg-ultimate-90');
      expect(afterMismatch.voucherError).toContain('90 min');

      // 4. Thrown error propagates cleanly from applyGiftCertificateForCheckout
      applyCouponMock.mockRejectedValueOnce(new Error('Wix coupon service 503'));
      await expect(renderVoucher().applyGiftCertificateForCheckout(baseDraft, 'SDGC-60-ERR50300')).rejects.toThrow('Wix coupon service 503');

      // 4b. Draft invalidation (e.g. entering Date of Birth after applying 100-off) preserves coupon for re-apply
      resetHarness();
      let storedDraft: typeof baseDraft & { couponId?: string; couponCode?: string; couponDiscountIls?: number } | null = null;
      const syncSetDraft = vi.fn((next) => { storedDraft = next; });
      const cart1 = { inputKey: 'dob-empty', cartId: 'cart-dob-1', totalIls: 850 };
      const cart1WithCoupon = { ...cart1, couponId: 'cpn-100', couponCode: '100-off', couponDiscountIls: 850, totalIls: 0 };
      const cart2 = { inputKey: 'dob-1990-05-15', cartId: 'cart-dob-2', totalIls: 850 };
      const cart2WithCoupon = { ...cart2, couponId: 'cpn-100', couponCode: '100-off', couponDiscountIls: 850, totalIls: 0 };
      const renderStatefulVoucher = (activeKey: string, extra: Partial<Parameters<typeof realUseBookingVoucher>[0]> = {}) => {
        const active = storedDraft && storedDraft.inputKey === activeKey ? storedDraft : null;
        return renderVoucher({
          initialVoucherCode: '',
          draft: {
            draft: storedDraft,
            activeDraft: active,
            setDraft: syncSetDraft,
            ensureDraft: vi.fn(async () => active ?? (storedDraft = { ...cart1, inputKey: activeKey })),
          },
          ...extra,
        });
      };

      applyCouponMock.mockResolvedValueOnce({ kind: 'applied', draft: cart1WithCoupon, discountIls: 850, percentageOff: 100, totalIls: 0 });
      let vState = renderStatefulVoucher('dob-empty');
      await vState.verifyVoucher('100-off');
      vState = renderStatefulVoucher('dob-empty');
      expect(vState.isCouponApplied).toBe(true);
      expect(vState.voucherCode).toBe('');
      expect(vState.wixCheckoutCodeKind).toBe('gift-card');

      // User now enters a non-birthday Date of Birth -> draftKey changes, activeDraft becomes null
      vState = renderStatefulVoucher('dob-1990-05-15');
      vState = renderStatefulVoucher('dob-1990-05-15');
      expect(vState.voucherCode).toBe('100-off');
      expect(vState.wixCheckoutCodeKind).toBe('coupon');
      expect(vState.preservedCouponCode).toBe('100-off');

      // Submit re-applies preserved coupon onto Cart #2 and clears preservedCouponCode
      applyCouponMock.mockResolvedValueOnce({ kind: 'applied', draft: cart2WithCoupon, discountIls: 850, percentageOff: 100, totalIls: 0 });
      await expect(vState.reapplyCouponForCheckout(cart2, '100-off')).resolves.toEqual(cart2WithCoupon);
      vState = renderStatefulVoucher('dob-1990-05-15');
      expect(vState.preservedCouponCode).toBeNull();
      expect(vState.isCouponApplied).toBe(true);

      // If entering Date of Birth DOES activate Birthday 15%, coupon MUST NOT be preserved and error must display
      vState = renderStatefulVoucher('dob-birthday-month', { birthdayDiscountApplied: true });
      vState = renderStatefulVoucher('dob-birthday-month', { birthdayDiscountApplied: true });
      expect(vState.preservedCouponCode).toBeNull();
      expect(vState.voucherCode).toBe('');
      expect(vState.wixCheckoutCodeKind).toBe('gift-card');
      expect(vState.voucherError).toBe(translations.en.booking.wixBirthdayCouponNotCombinable);

      // Manually editing/clearing a preserved coupon clears preservedCouponCode
      storedDraft = cart1WithCoupon;
      vState = renderStatefulVoucher('dob-1990-05-15');
      vState = renderStatefulVoucher('dob-1990-05-15');
      expect(vState.preservedCouponCode).toBe('100-off');
      vState.setVoucherCode('');
      vState = renderStatefulVoucher('dob-1990-05-15');
      expect(vState.preservedCouponCode).toBeNull();

      // 4c. URL-prefilled promo codes (?code= / ?voucher=) seed preservedCouponCode and sync when initialVoucherCode changes
      resetHarness();
      storedDraft = null;
      let urlVoucher = renderVoucher({ initialVoucherCode: 'WINGMAN-AB12CD34', draft: { draft: null, activeDraft: null, setDraft: syncSetDraft, ensureDraft: vi.fn(async () => baseDraft) } });
      expect(urlVoucher.voucherCode).toBe('WINGMAN-AB12CD34');
      expect(urlVoucher.preservedCouponCode).toBe('WINGMAN-AB12CD34');
      // In-app navigation changes ?code= while /book stays mounted -> syncs input, tab, and preservedCouponCode
      urlVoucher = renderVoucher({ initialVoucherCode: '100-OFF', draft: { draft: null, activeDraft: null, setDraft: syncSetDraft, ensureDraft: vi.fn(async () => baseDraft) } });
      urlVoucher = renderVoucher({ initialVoucherCode: '100-OFF', draft: { draft: null, activeDraft: null, setDraft: syncSetDraft, ensureDraft: vi.fn(async () => baseDraft) } });
      expect(urlVoucher.voucherCode).toBe('100-OFF');
      expect(urlVoucher.wixCheckoutCodeKind).toBe('coupon');
      expect(urlVoucher.preservedCouponCode).toBe('100-OFF');

      // 4d. Mounted ?code= transition after an older coupon is already applied invalidates the stale coupon draft, discount, and success banner
      resetHarness();
      storedDraft = null;
      syncSetDraft.mockClear();
      const cartOld = { inputKey: 'k-url', cartId: 'cart-old-1', totalIls: 690 };
      const cartOldApplied = { ...cartOld, couponId: 'cpn-old', couponCode: 'OLD10', couponDiscountIls: 100, totalIls: 590 };
      const renderMountedUrlVoucher = (code: string) =>
        renderVoucher({
          initialVoucherCode: code,
          draft: {
            draft: storedDraft,
            activeDraft: storedDraft,
            setDraft: syncSetDraft,
            ensureDraft: vi.fn(async () => storedDraft ?? (storedDraft = cartOld)),
          },
        });

      applyCouponMock.mockResolvedValueOnce({ kind: 'applied', draft: cartOldApplied, discountIls: 100, percentageOff: 15, totalIls: 590 });
      let mounted = renderMountedUrlVoucher('OLD10');
      await mounted.verifyVoucher('OLD10');
      mounted = renderMountedUrlVoucher('OLD10');
      expect(mounted.isCouponApplied).toBe(true);
      expect(mounted.voucherDiscount).toBe(100);
      expect(mounted.voucherSuccess).toBeTruthy();

      // Navigate while /book stays mounted from ?code=OLD10 -> ?code=NEW20
      mounted = renderMountedUrlVoucher('NEW20');
      mounted = renderMountedUrlVoucher('NEW20');
      expect(syncSetDraft).toHaveBeenCalledWith(null);
      expect(storedDraft).toBeNull();
      expect(mounted.voucherDiscount).toBe(0);
      expect(mounted.voucherSuccess).toBe('');
      expect(mounted.voucherError).toBe('');
      expect(mounted.voucherCode).toBe('NEW20');
      expect(mounted.wixCheckoutCodeKind).toBe('coupon');
      expect(mounted.preservedCouponCode).toBe('NEW20');

      // 5. Native Gift Card apply happy path, remove (ok + error), 428 discount preservation, draft-reset GC notice, subscription wipe, SDGC under Birthday, inFlightRef guard
      resetHarness();
      storedDraft = null;
      const gcDraft = { ...baseDraft, giftCardId: 'gc-1', giftCardObfuscatedCode: '****K98D', giftCardCreditIls: 300, totalIls: 390 };
      const renderGcVoucher = (extra: Partial<Parameters<typeof realUseBookingVoucher>[0]> = {}) =>
        renderVoucher({
          initialVoucherCode: '',
          draft: {
            draft: storedDraft,
            activeDraft: storedDraft && storedDraft.inputKey === 'k1' ? storedDraft : null,
            setDraft: syncSetDraft,
            ensureDraft: vi.fn(async () => storedDraft ?? (storedDraft = { ...baseDraft })),
          },
          ...extra,
        });
      applyGiftCardMock.mockResolvedValueOnce({ draft: gcDraft, appliedCreditIls: 300, totalIls: 390 });
      let gv = renderGcVoucher();
      gv.selectCodeKind('gift-card');
      gv = renderGcVoucher();
      await gv.verifyVoucher('SECRET-BEARER-GC');
      gv = renderGcVoucher();
      expect(gv.voucherCode).toBe('');
      expect(gv.voucherDiscount).toBe(300);
      expect(gv.wixCheckoutCodeKind).toBe('coupon');

      // 428 error preserves existing activeDraft discount
      applyCouponMock.mockRejectedValueOnce(new WixDraftPrepareError('reauth', 428));
      await gv.verifyVoucher('SAVE10');
      gv = renderGcVoucher();
      expect(gv.voucherDiscount).toBe(300);
      expect(gv.voucherError.length).toBeGreaterThan(0);

      // inFlightRef ignores concurrent verify while first call is pending
      const beforeInFlightCalls = applyCouponMock.mock.calls.length;
      let releaseFirst!: () => void;
      applyCouponMock.mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = () => resolve({ kind: 'applied', draft: gcDraft, discountIls: 0, percentageOff: 0, totalIls: 390 }); }));
      const p1 = gv.verifyVoucher('ONCE');
      await gv.verifyVoucher('TWICE');
      releaseFirst();
      await p1;
      expect(applyCouponMock).toHaveBeenCalledTimes(beforeInFlightCalls + 1);

      // handleRemoveVoucher failure surfaces error, success clears Gift Card
      removeCodeMock.mockRejectedValueOnce(new Error('503'));
      await gv.removeVoucher('gift-card');
      gv = renderGcVoucher();
      expect(gv.voucherError).toBe(translations.en.booking.wixGiftCardVerifyFailed);

      removeCodeMock.mockResolvedValueOnce({ ...baseDraft, totalIls: 690 });
      await gv.removeVoucher('gift-card');
      gv = renderGcVoucher();
      expect(gv.voucherDiscount).toBe(0);
      expect(gv.wixCheckoutCodeKind).toBe('gift-card');

      // Finding 10: draft reset clearing a draft with giftCardId surfaces wixGiftCardApplyFirst notice
      storedDraft = { ...gcDraft, inputKey: 'old-key' };
      gv = renderGcVoucher();
      gv = renderGcVoucher();
      expect(gv.voucherError).toBe(translations.en.booking.wixGiftCardApplyFirst);

      // ?code= transition preserves SDGC-* under Birthday (not Loyalty/Promo45), and subscription mode wipes state
      gv = renderGcVoucher({ initialVoucherCode: 'SDGC-60-KEEP1234', birthdayDiscountApplied: true });
      gv = renderGcVoucher({ initialVoucherCode: 'SDGC-60-KEEP1234', birthdayDiscountApplied: true });
      expect(gv.voucherCode).toBe('SDGC-60-KEEP1234');
      gv = renderGcVoucher({ isWixSubscriptionRedemption: true });
      gv = renderGcVoucher({ isWixSubscriptionRedemption: true });
      expect(gv.voucherCode).toBe('');
      expect(gv.voucherError).toBe('');

      // 6. useNativeModal: drag from inside dialog panel onto backdrop MUST NOT dismiss; direct backdrop click MUST dismiss
      resetHarness();
      const onClose = vi.fn();
      h.beginRender();
      const modal = realUseNativeModal(onClose);
      const fakeDialog = { open: true, close: vi.fn(() => onClose()), showModal: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as HTMLDialogElement;
      const fakeInner = {} as HTMLElement;
      modal.dialogRef.current = fakeDialog;

      // Press started inside panel, released on backdrop -> stays open
      modal.lightDismissPointerDown({ target: fakeInner, currentTarget: fakeDialog } as unknown as React.PointerEvent<HTMLDialogElement>);
      modal.lightDismiss({ target: fakeDialog, currentTarget: fakeDialog } as unknown as React.MouseEvent<HTMLDialogElement>);
      expect(onClose).not.toHaveBeenCalled();

      // Press started on backdrop and released on backdrop -> closes
      modal.lightDismissPointerDown({ target: fakeDialog, currentTarget: fakeDialog } as unknown as React.PointerEvent<HTMLDialogElement>);
      modal.lightDismiss({ target: fakeDialog, currentTarget: fakeDialog } as unknown as React.MouseEvent<HTMLDialogElement>);
      expect(onClose).toHaveBeenCalledTimes(1);
    }, { unmock: ['@/lib/i18n/use-namespace-copy', '@/lib/booking/client'] });
  });
});
