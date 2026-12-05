import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT, parseSource } from './_support/source';
import { importEdgesOf } from './_support/import-graph';
import BookLayout from '@/app/(public)/book/layout';
import { AddonCard } from '@/components/booking/AddonCard';
import { RouteIntentBanner } from '@/components/booking/RouteIntentBanner';
import {
  ServerIsraelTodayProvider,
  useServerBirthdayPricingEnabled,
} from '@/components/booking/ServerIsraelToday';
import { useBookingBirthday } from '@/components/booking/hooks/use-booking-birthday';
import { useBookingCheckout } from '@/components/booking/hooks/use-booking-checkout';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { StorefrontAddonCard } from '@/components/scheduler/StorefrontAddonCard';
import { AuthProvider } from '@/lib/auth/auth-context';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { EXPERIENCE_ROUTES_COPY, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import { translations } from '@/lib/i18n/translations';
import {
  WixDraftPrepareError,
  getUpgradePromoCopy,
  prepareWixCheckoutDraft,
} from '@/lib/booking/client';
import {
  calculateMissionManifest,
  pruneAddonsExceedingSlot,
} from '@/lib/scheduler/mission-calculator';
import { previewAddonUpgrade } from '@/lib/scheduler/mission-upgrade-promo';
import {
  computeWixMaxAvailableMinutes,
  mergeOpenIntervals,
  resetWixAvailabilityCacheForTests,
} from '@/lib/wix/availability-adapter';
import * as checkoutClient from '@/lib/wix/booking-checkout-client';
import { WixBookingCheckoutClientError } from '@/lib/wix/booking-checkout-client';
import * as wixBookings from '@/lib/wix/bookings';
import * as wixClient from '@/lib/wix/client';
import { WixBookingsReaderError, listConfirmedWixBookingIntervals, queryWixExtendedBookings, resetWixBookingsReaderAuthForTests } from '@/lib/wix/bookings-reader';
import * as memberClient from '@/lib/wix/member-client';
import * as memberClientConfig from '@/lib/wix/member-client-config';
import { listWixPlans, resetWixPlansCacheForTests } from '@/lib/wix/plans';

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

const DRAFT_INPUT = {
  inputKey: 'k1',
  packageId: 'pkg-captain-60',
  bookingDate: '2026-12-27',
  startTime: '10:00',
  pilotName: 'Ada Lovelace',
  pilotEmail: 'ada@example.com',
  pilotPhone: '0547773074',
  notes: '',
  paymentStartFailed: 'Payment start failed.',
};

const SLOT_PAYLOAD = {
  slotAvailability: {
    serviceId: '4d52163a-1985-48cb-bf8c-92535e56e76a',
    scheduleId: 'sched-1',
    localStartDate: '2026-12-27T10:00:00',
    localEndDate: '2026-12-27T11:00:00',
    bookable: true,
  },
  timeZone: 'Asia/Jerusalem',
  location: { id: 'loc-1', locationType: 'BUSINESS' as const },
  paymentOptions: { online: true, inPerson: false },
};

beforeEach(() => {
  wixBookings.resetWixServicesCacheForTests();
  resetWixPlansCacheForTests();
  resetWixAvailabilityCacheForTests();
  resetWixBookingsReaderAuthForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  connectionMock.mockClear();
});

describe('Round-11 ponytail audit — booking & Wix fixes', () => {
  describe('#3: useBookingCheckout invalidates stale draft & clears rejected 401/403 member session', () => {
    function captureCheckout(setDraft: React.Dispatch<React.SetStateAction<{ inputKey: string; cartId: string; totalIls: number } | null>>) {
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
      renderToStaticMarkup(
        React.createElement(AuthProvider, null, React.createElement(Probe))
      );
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

  describe('#4: prepareWixCheckoutDraft wraps WixBookingCheckoutClientError into WixDraftPrepareError', () => {
    it('rethrows 400/409 checkout errors as WixDraftPrepareError preserving message and status', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SLOT_PAYLOAD), { status: 200 })));
      vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
      vi.spyOn(checkoutClient, 'prepareWixBookingCheckout').mockRejectedValueOnce(
        new WixBookingCheckoutClientError('Pilot email is invalid', 400)
      );

      let caught: unknown;
      try {
        await prepareWixCheckoutDraft(DRAFT_INPUT);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(WixDraftPrepareError);
      expect((caught as WixDraftPrepareError).message).toBe('Pilot email is invalid');
      expect((caught as WixDraftPrepareError).status).toBe(400);
    });

    it('retries once on 401/403 and throws WixDraftPrepareError if the retry still fails', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SLOT_PAYLOAD), { status: 200 })));
      vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
      const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
      const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
      vi.spyOn(checkoutClient, 'prepareWixBookingCheckout')
        .mockRejectedValueOnce(new WixBookingCheckoutClientError('Token expired', 401))
        .mockRejectedValueOnce(new WixBookingCheckoutClientError('Slot taken', 409));

      let caught: unknown;
      try {
        await prepareWixCheckoutDraft(DRAFT_INPUT);
      } catch (err) {
        caught = err;
      }

      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(notifySpy).toHaveBeenCalledTimes(1);
      expect(caught).toBeInstanceOf(WixDraftPrepareError);
      expect((caught as WixDraftPrepareError).status).toBe(409);
      expect((caught as WixDraftPrepareError).message).toBe('Slot taken');
    });

    it('rethrows non-WixBookingCheckoutClientError (e.g. network TypeError) unchanged', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SLOT_PAYLOAD), { status: 200 })));
      vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as never);
      vi.spyOn(checkoutClient, 'prepareWixBookingCheckout').mockRejectedValueOnce(new TypeError('Failed to fetch'));

      await expect(prepareWixCheckoutDraft(DRAFT_INPUT)).rejects.toBeInstanceOf(TypeError);
    });
  });

  describe('#5: BookLayout provides birthdayDiscountEnabled synchronously to useBookingBirthday', () => {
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
          React.createElement(
            ServerIsraelTodayProvider,
            { value: '2026-12-26', birthdayDiscountEnabled: true, children: React.createElement(Probe) }
          )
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
        React.createElement(
          LanguageProvider,
          { initialLanguage: 'en', children: React.createElement(Probe) }
        )
      );
      expect(capturedMode).toBe('wix');
    });
  });

  describe('#6: computeWixMaxAvailableMinutes clamps to enclosing open interval across mid-day Wix Blocked Time', () => {
    it('merges contiguous availability and splits across a mid-day block', () => {
      const intervals = mergeOpenIntervals([
        { startMinutes: 10 * 60, endMinutes: 11 * 60 },
        { startMinutes: 11 * 60, endMinutes: 13 * 60 },
        { startMinutes: 15 * 60, endMinutes: 22 * 60 },
      ]);
      expect(intervals).toEqual([
        { startMinutes: 600, endMinutes: 780 },
        { startMinutes: 900, endMinutes: 1320 },
      ]);

      // 11:00–12:00 candidate with zero confirmed bookings, closing at 22:00, but blocked 13:00–15:00.
      const maxMin = computeWixMaxAvailableMinutes(
        '2026-12-27',
        { startMinutes: 11 * 60, endMinutes: 12 * 60, durationMinutes: 60 },
        [],
        22 * 60,
        intervals
      );
      expect(maxMin).toBe(120); // Stops at 13:00, never extends past block to 22:00 (660m).
    });
  });

  describe('#12: clearIfWixSessionRejected returns boolean and useSubscriptionCheckout retries ONLY on 401/403', () => {
    it('clearIfWixSessionRejected returns true only on 401/403 and false on 5xx/other', () => {
      const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
      expect(memberClient.clearIfWixSessionRejected({ details: { httpStatus: 500 } })).toBe(false);
      expect(memberClient.clearIfWixSessionRejected(new Error('network'))).toBe(false);
      expect(clearSpy).not.toHaveBeenCalled();

      expect(memberClient.clearIfWixSessionRejected({ details: { httpStatus: 401 } })).toBe(true);
      expect(memberClient.clearIfWixSessionRejected({ details: { httpStatus: 403 } })).toBe(true);
    });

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

      // Must NOT retry /api/subscriptions/checkout with wixMemberCheckout: false.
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

  describe('#13: Wix API resilience (empty cache guard, 502 malformed JSON, early promo rejection, clientId cache key)', () => {
    it('listWixServices does not cache empty transient responses', async () => {
      const postSpy = vi
        .spyOn(wixClient, 'wixPost')
        .mockResolvedValueOnce({ services: [] })
        .mockResolvedValueOnce({ services: [{ id: 'svc-1', name: 'Captain 60', type: 'APPOINTMENT' }] });

      expect(await wixBookings.listWixServices()).toEqual([]);
      const second = await wixBookings.listWixServices();
      expect(second).toHaveLength(1);
      // Third call hits cache (no extra wixPost call).
      expect(await wixBookings.listWixServices()).toHaveLength(1);
      expect(postSpy).toHaveBeenCalledTimes(2);
    });

    it('bookings-reader throws WixBookingsReaderError(502) on non-JSON or malformed upstream payloads', async () => {
      vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'test-key');
      vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(new Response('<html>Bad Gateway</html>', { status: 200 }))
      );

      let caught: unknown;
      try {
        await listConfirmedWixBookingIntervals('2026-12-27');
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(WixBookingsReaderError);
      expect((caught as WixBookingsReaderError).status).toBe(502);

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(new Response('not-json', { status: 200 }))
      );
      await expect(queryWixExtendedBookings({})).rejects.toMatchObject({ status: 502 });
    });

    it('resolveWixBookingCheckout rejects pkg-promo-45 on Wed-Sat before making any Wix network call', async () => {
      vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'cid-test');
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      const { resolveWixBookingCheckout, WixBookingUnavailableError } = await import('@/lib/wix/booking-checkout');

      // 2026-12-30 is Wednesday (non-promo day).
      await expect(
        resolveWixBookingCheckout({
          packageId: 'pkg-promo-45',
          bookingDate: '2026-12-30',
          startTime: '10:00',
        })
      ).rejects.toBeInstanceOf(WixBookingUnavailableError);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('listWixPlans keys its cache by getWixClientId() rather than raw process.env', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'false');
      vi.stubEnv('NEXT_DIST_DIR', '.next');
      vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
      const postSpy = vi
        .spyOn(wixClient, 'wixPost')
        .mockResolvedValueOnce({ plans: [{ id: 'p1', name: '5x60' }] })
        .mockResolvedValueOnce({ plans: [{ id: 'p2', name: '3x60' }] });

      const plans = await listWixPlans();
      expect(plans).toHaveLength(1);
      expect(plans[0]?.id).toBe('p1');
      // Same manifest clientId hits cache.
      expect((await listWixPlans())[0]?.id).toBe('p1');
      expect(postSpy).toHaveBeenCalledTimes(1);

      // Switching to a different explicit client id must invalidate the cache rather than colliding on ''.
      vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'other-client-id');
      const plans2 = await listWixPlans();
      expect(plans2[0]?.id).toBe('p2');
      expect(postSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('#14: scheduler manifest dedupe, error state reset, and non-contradictory tier-sold-out copy', () => {
    it('deduplicates repeated add-on IDs in calculateMissionManifest and pruneAddonsExceedingSlot', () => {
      const manifest = calculateMissionManifest({
        pkg: CAPTAIN_60,
        slot: SLOT_1000,
        selectedAddonIds: ['addon-cold-dark', 'addon-cold-dark'],
        availableAddons: FLIGHT_ADDONS,
      });
      expect(manifest.selectedAddonItems).toHaveLength(1);
      expect(manifest.totalDurationMinutes).toBe(90);
      expect(manifest.subtotalIls).toBe(850);

      expect(
        pruneAddonsExceedingSlot(
          ['addon-cold-dark', 'addon-cold-dark'],
          FLIGHT_ADDONS,
          60,
          180,
          'recreational'
        )
      ).toEqual(['addon-cold-dark']);
      expect(
        pruneAddonsExceedingSlot(
          ['addon-cold-dark', 'addon-cold-dark'],
          FLIGHT_ADDONS,
          60,
          180
        )
      ).toEqual(['addon-cold-dark']);
    });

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

    it('clears stale durationAvailability in use-booking-schedule catch block', () => {
      const source = readFileSync(
        path.join(REPO_ROOT, 'components/booking/hooks/use-booking-schedule.ts'),
        'utf8'
      );
      expect(source).toMatch(/catch\s*\(err\)\s*\{[\s\S]*?setDurationAvailability\(\{\}\)/);
    });
  });

  describe('#17: /book avoids statically importing lib/data/experience-routes', () => {
    it('keeps experience-routes out of static value imports in use-booking-url-intent and RouteIntentBanner', () => {
      for (const relPath of [
        'components/booking/hooks/use-booking-url-intent.ts',
        'components/booking/RouteIntentBanner.tsx',
      ]) {
        const fullPath = path.join(REPO_ROOT, relPath);
        const source = parseSource(fullPath);
        const staticValueRouteImports = importEdgesOf(fullPath, source).filter(
          (edge) =>
            !edge.typeOnly &&
            edge.to.endsWith(path.join('lib', 'data', 'experience-routes.ts'))
        );
        // Only dynamic import() is allowed; verify static import declarations are type-only.
        const raw = readFileSync(fullPath, 'utf8');
        expect(raw).not.toMatch(/^import\s+\{[^}]*\}\s+from\s+['"]@\/lib\/data\/experience-routes['"]/m);
        expect(staticValueRouteImports.length).toBeLessThanOrEqual(1); // the lazy dynamic import()
      }
    });

    it('RouteIntentBanner renders nothing without route/adventure and renders banner with passed routesCopy', () => {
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

      const extremeRoute = WORLD_ROUTES.find((r) => r.id === 'route-extreme-airports')!;
      const extremeAddon = FLIGHT_ADDONS.find((a) => a.id === 'addon-extreme-airports')!;
      const rendered = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          { initialLanguage: 'en', children: null },
          React.createElement(RouteIntentBanner, {
            selectedRoute: extremeRoute,
            requestedRoute: undefined,
            routesCopy: EXPERIENCE_ROUTES_COPY,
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
});
