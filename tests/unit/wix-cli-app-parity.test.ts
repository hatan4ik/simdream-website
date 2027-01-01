import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  applyBirthdayDiscount,
  getBirthdayDiscountPercent,
  isBirthdayDiscountApplicablePackage,
} from '@/lib/discounts/birthday';
import {
  EXTRA_JUMPSEAT_ADDON_ID,
  OFFPEAK_MODULE_ADDON_IDS,
  OFFPEAK_UPGRADES,
  REDEEM_CAP_OFFPEAK_PERCENT,
  REDEEM_CAP_PEAK_PERCENT,
  REDEEM_MAX_SINGLE_FLIGHT_ILS,
  REDEEM_MIN_ILS,
  isCrewClubOffPeakDeparture,
  isEligibleLoyaltyPackage,
} from '@/lib/loyalty/loyalty-rules';
import { is45MinutePromoDay, timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import { packageAllowsAddons } from '@/lib/scheduler/mission-calculator';
import { isWithin45MinutePromoWindow } from '@/lib/scheduler/israel-clock';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { encodeBase64Url } from '@/lib/wix/birthday-pricing-claim';
import {
  WIX_ADDON_PRODUCT_IDS,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  WIX_STORES_APP_ID,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import {
  CAPTAIN_60_ID,
  COLD_DARK_ADDON_ID,
  DISCOVERY_30_ID,
  JUMPSEAT_ADDON_ID,
  PROMO_45_ID,
  TEST_SECRET,
  ULTIMATE_90_ID,
  mkBirthdayClaim,
  mkLoyaltyClaim,
} from './_support/wix-cli-handlers-fixtures';
import {
  EXTRA_JUMPSEAT_IDS,
  OFFPEAK_MODULE_IDS,
  REDEEM_CAP_OFFPEAK_PERCENT as CLI_REDEEM_CAP_OFFPEAK_PERCENT,
  REDEEM_CAP_PEAK_PERCENT as CLI_REDEEM_CAP_PEAK_PERCENT,
  REDEEM_MAX_SINGLE_FLIGHT_ILS as CLI_REDEEM_MAX_SINGLE_FLIGHT_ILS,
  REDEEM_MIN_ILS as CLI_REDEEM_MIN_ILS,
  SERVICE_PRICING,
  UPGRADE_RETAIL_MIN_ILS,
  WIX_STORES_APP_ID as CLI_WIX_STORES_APP_ID,
  applyPercentDiscount,
  calculateLoyaltyDiscountIls,
  contactMatchesIdentityKeys,
  hmacSha256Digests,
  israelSlotContext,
  servicePricingFor,
  verifyClaimToken,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/birthday-claim';
import {
  GIFT_INSTRUMENT_PRODUCT_IDS as CLI_GIFT_INSTRUMENT_PRODUCT_IDS,
  WIX_GIFT_CARD_PRODUCT_ID as CLI_WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID as CLI_WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS as CLI_WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/gift-instruments';
import {
  classifyPaymentStatusEvent,
  forwardSimDreamOrderEvent,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/order-webhook-forwarder';

async function signRawClaim(payload: Record<string, unknown>, secret = TEST_SECRET): Promise<string> {
  const encoded = encodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const { base64url: sig } = await hmacSha256Digests(secret, encoded);
  return `${encoded}.${sig}`;
}

describe('Wix CLI Custom App — catalog, loyalty & add-on parity', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps SERVICE_PRICING and servicePricingFor() in 1:1 parity with SIMULATOR_PACKAGES and Wix catalog', () => {
    expect(Object.keys(SERVICE_PRICING)).toHaveLength(SIMULATOR_PACKAGES.length);
    expect(CLI_WIX_STORES_APP_ID).toBe(WIX_STORES_APP_ID);

    for (const pkg of SIMULATOR_PACKAGES) {
      const serviceId = wixServiceIdFor(pkg.id);
      expect(serviceId, `Missing Wix service ID for ${pkg.id}`).toBeTruthy();
      const spec = servicePricingFor(serviceId!);
      expect(spec, `Missing SERVICE_PRICING entry for ${pkg.id}`).toBeDefined();
      expect(spec!.packageId).toBe(pkg.id);
      expect(spec!.priceIls).toBe(pkg.priceIls);
      expect(spec!.primeTimePriceIls).toBe(pkg.primeTimePriceIls);
      expect(spec!.birthdayEligible).toBe(isBirthdayDiscountApplicablePackage(pkg.id));
      expect(spec!.birthdayPercent).toBe(getBirthdayDiscountPercent(pkg.id));
      expect(spec!.loyaltyEligible).toBe(isEligibleLoyaltyPackage(pkg.id));
      expect(spec!.allowsAddons).toBe(packageAllowsAddons(pkg) && pkg.category !== 'corporate');
    }
  });

  it('supports WIX_SERVICE_ID_GRAND_120 override and matches birthday rounding across all packages', () => {
    const customId = '11111111-2222-3333-4444-555555555555';
    vi.stubEnv('WIX_SERVICE_ID_GRAND_120', customId);
    const grandPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120')!;
    expect(servicePricingFor(customId)).toEqual({
      packageId: 'pkg-grand-120',
      priceIls: grandPkg.priceIls,
      birthdayEligible: true,
      birthdayPercent: 15,
      loyaltyEligible: true,
      allowsAddons: true,
    });
    expect(servicePricingFor('unknown-service-id')).toBeUndefined();

    for (const pkg of SIMULATOR_PACKAGES) {
      for (const pct of [10, 15]) {
        expect(applyPercentDiscount(pkg.priceIls, pct)).toBe(applyBirthdayDiscount(pkg.priceIls, pct).totalIls);
      }
    }
  });

  it('keeps loyalty redemption caps, upgrade specs, and add-on IDs in 1:1 parity with registries', () => {
    expect(CLI_REDEEM_MIN_ILS).toBe(REDEEM_MIN_ILS);
    expect(CLI_REDEEM_MAX_SINGLE_FLIGHT_ILS).toBe(REDEEM_MAX_SINGLE_FLIGHT_ILS);
    expect(CLI_REDEEM_CAP_PEAK_PERCENT).toBe(REDEEM_CAP_PEAK_PERCENT);
    expect(CLI_REDEEM_CAP_OFFPEAK_PERCENT).toBe(REDEEM_CAP_OFFPEAK_PERCENT);
    expect(Object.keys(UPGRADE_RETAIL_MIN_ILS).sort()).toEqual(OFFPEAK_UPGRADES.map((u) => u.id).sort());
    for (const u of OFFPEAK_UPGRADES) {
      expect(UPGRADE_RETAIL_MIN_ILS[u.id]).toEqual({ retailMinIls: u.retailValueMinIls, offPeakOnly: u.offPeakOnly });
    }
    expect(EXTRA_JUMPSEAT_IDS).toEqual(
      new Set([WIX_NATIVE_ADDON_ENTRIES[EXTRA_JUMPSEAT_ADDON_ID].id, WIX_ADDON_PRODUCT_IDS[EXTRA_JUMPSEAT_ADDON_ID]])
    );
    expect(OFFPEAK_MODULE_IDS).toEqual(
      new Set(OFFPEAK_MODULE_ADDON_IDS.flatMap((id) => [WIX_NATIVE_ADDON_ENTRIES[id].id, WIX_ADDON_PRODUCT_IDS[id]]))
    );
    expect(CLI_WIX_GIFT_CARDS_APP_ID).toBe(WIX_GIFT_CARDS_APP_ID);
    expect(CLI_WIX_GIFT_CARD_PRODUCT_ID).toBe(WIX_GIFT_CARD_PRODUCT_ID);
    expect(CLI_WIX_GIFT_CERTIFICATE_PRODUCT_IDS).toEqual(WIX_GIFT_CERTIFICATE_PRODUCT_IDS);
    expect(CLI_GIFT_INSTRUMENT_PRODUCT_IDS).toEqual(
      new Set([WIX_GIFT_CARD_PRODUCT_ID, ...Object.values(WIX_GIFT_CERTIFICATE_PRODUCT_IDS)])
    );
  });
});

describe('Wix CLI Custom App — verifyClaimToken() & contact identity binding', () => {
  it('verifies valid birthday (10% and 15%) and loyalty claims minted by Next.js', async () => {
    const identityKeys = await birthdayClaimIdentityKeys({ email: 'Pilot@SimDream.co.il', phone: '050-123-4567' }, TEST_SECRET);
    const bday15 = await mkBirthdayClaim({ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, flightDate: '2026-12-20', discountPercent: 15 });
    const verified15 = await verifyClaimToken(bday15, TEST_SECRET);
    expect(verified15).toEqual({
      packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, flightDate: '2026-12-20',
      promoKind: 'birthday', discountPercent: 15, identityKeys,
    });

    const bday10 = await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, flightDate: '2026-12-20', discountPercent: 10 });
    expect(await verifyClaimToken(bday10, TEST_SECRET)).toMatchObject({ promoKind: 'birthday', discountPercent: 10 });

    const loyalty = await mkLoyaltyClaim({
      packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, flightDate: '2026-12-20', startTime: '10:00',
      discountIls: 160, holdId: 'hold-abc-123', upgradeId: 'offpeak_plus_30m',
    });
    expect(await verifyClaimToken(loyalty, TEST_SECRET)).toEqual({
      packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, flightDate: '2026-12-20', startTime: '10:00',
      promoKind: 'loyalty', discountPercent: 0, discountIls: 160, holdId: 'hold-abc-123', upgradeId: 'offpeak_plus_30m', identityKeys,
    });

    const intlKeys = await birthdayClaimIdentityKeys({ email: 'other-email@example.com', phone: '+972-50-123-4567' }, TEST_SECRET);
    const landlineKeys = await birthdayClaimIdentityKeys({ email: 'other-email@example.com', phone: '03-555-1234' }, TEST_SECRET);
    const contactCases: Array<[Record<string, string>, readonly string[] | undefined, boolean]> = [
      [{ email: 'pilot@simdream.co.il' }, verified15?.identityKeys, true],
      [{ phone: '+972-50-123-4567' }, verified15?.identityKeys, true],
      [{ phone: '00972501234567' }, verified15?.identityKeys, true],
      [{ phone: '+972-050-123-4567' }, verified15?.identityKeys, true],
      [{ phone: '00972-050-123-4567' }, verified15?.identityKeys, true],
      [{ phone: '00501234567' }, verified15?.identityKeys, false],
      [{ email: 'other@example.com', phone: '0529999999' }, verified15?.identityKeys, false],
      [{ phone: '00972501234567' }, intlKeys, true],
      [{ phone: '+972-050-123-4567' }, intlKeys, true],
      [{ phone: '050-123-4567' }, intlKeys, true],
      [{ phone: '0097235551234' }, landlineKeys, true],
      [{ phone: '+972-03-555-1234' }, landlineKeys, true],
    ];
    for (const [contact, keys, expected] of contactCases) {
      await expect(contactMatchesIdentityKeys(contact, keys, TEST_SECRET)).resolves.toBe(expected);
    }
  });

  it('rejects unknown promoKind, retired prepaid, missing birthday b, invalid d, expired, and tampered tokens', async () => {
    const exp = Math.floor(Date.now() / 1_000) + 600;
    const base = { v: 1, p: 'pkg-ultimate-90', s: ULTIMATE_90_ID, f: '2026-12-20', e: exp };

    const invalidPayloads: Array<Record<string, unknown>> = [
      { ...base, k: 'vip_bonus', b: '12-18', d: 15 },
      { ...base, k: 'prepaid', d: 0 },
      { ...base, k: 'birthday', d: 15 },
      { ...base, b: '   ', d: 15 },
      { ...base, b: 'not-mm-dd', d: 15 },
      { ...base, b: '12-18', d: '15' },
      { ...base, b: '12-18', d: 25 },
      { ...base, b: '12-18', c: 100 },
      { ...base, b: '12-18', t: '10:00' },
      { ...base, k: 'loyalty', c: 100, t: '25:00' },
      { ...base, k: 'loyalty', c: 100, d: 15 },
      { ...base, k: 'loyalty', c: 100, d: '0' },
    ];
    for (const payload of invalidPayloads) {
      expect(await verifyClaimToken(await signRawClaim(payload), TEST_SECRET)).toBeNull();
    }

    const expiredToken = await signRawClaim({ ...base, b: '12-18', e: Math.floor(Date.now() / 1_000) - 60 });
    expect(await verifyClaimToken(expiredToken, TEST_SECRET)).toBeNull();
    expect(await verifyClaimToken(expiredToken, TEST_SECRET, { allowExpired: true })).not.toBeNull();

    const validToken = await signRawClaim({ ...base, b: '12-18' });
    const [payloadPart, sigPart] = validToken.split('.');
    expect(await verifyClaimToken(`${payloadPart}.${sigPart.slice(0, -2)}AA`, TEST_SECRET)).toBeNull();
    expect(await verifyClaimToken(validToken, 'too-short-secret')).toBeNull();
  });
});

describe('Wix CLI Custom App — israelSlotContext() & DST / Promo-45 / Off-Peak parity', () => {
  it('matches Crew Club off-peak and Daytime Special 45m windows across Sun–Tue, Wed–Sat, and DST', () => {
    const cases = [
      // Winter (IST = UTC+2): Sunday 2026-11-08
      { iso: '2026-11-08T07:59:00.000Z', flightDate: '2026-11-08', startTime: '09:59', isPrimeTime: false, isOffPeak: false, isPromo45Window: false },
      { iso: '2026-11-08T08:00:00.000Z', flightDate: '2026-11-08', startTime: '10:00', isPrimeTime: false, isOffPeak: true, isPromo45Window: true },
      { iso: '2026-11-08T15:59:00.000Z', flightDate: '2026-11-08', startTime: '17:59', isPrimeTime: false, isOffPeak: true, isPromo45Window: true },
      // 18:00 Sun–Tue: inclusive end of Daytime Special 45m, prime time (not Crew Club off-peak)
      { iso: '2026-11-08T16:00:00.000Z', flightDate: '2026-11-08', startTime: '18:00', isPrimeTime: true, isOffPeak: false, isPromo45Window: true },
      { iso: '2026-11-08T16:01:00.000Z', flightDate: '2026-11-08', startTime: '18:01', isPrimeTime: true, isOffPeak: false, isPromo45Window: false },
      // Tuesday daytime, Wednesday daytime/evening, Saturday morning
      { iso: '2026-11-10T12:30:00.000Z', flightDate: '2026-11-10', startTime: '14:30', isPrimeTime: false, isOffPeak: true, isPromo45Window: true },
      { iso: '2026-11-11T10:00:00.000Z', flightDate: '2026-11-11', startTime: '12:00', isPrimeTime: false, isOffPeak: false, isPromo45Window: false },
      { iso: '2026-11-11T16:00:00.000Z', flightDate: '2026-11-11', startTime: '18:00', isPrimeTime: true, isOffPeak: false, isPromo45Window: false },
      { iso: '2026-11-14T09:00:00.000Z', flightDate: '2026-11-14', startTime: '11:00', isPrimeTime: true, isOffPeak: false, isPromo45Window: false },
      // Summer DST (IDT = UTC+3) and DST fall-back Sunday (2026-10-25, IST = UTC+2)
      { iso: '2026-07-06T07:00:00.000Z', flightDate: '2026-07-06', startTime: '10:00', isPrimeTime: false, isOffPeak: true, isPromo45Window: true },
      { iso: '2026-07-06T15:00:00.000Z', flightDate: '2026-07-06', startTime: '18:00', isPrimeTime: true, isOffPeak: false, isPromo45Window: true },
      { iso: '2026-10-25T08:00:00.000Z', flightDate: '2026-10-25', startTime: '10:00', isPrimeTime: false, isOffPeak: true, isPromo45Window: true },
    ];

    for (const c of cases) {
      const slot = israelSlotContext(c.iso);
      expect(slot).toEqual({
        flightDate: c.flightDate,
        startTime: c.startTime,
        isPrimeTime: c.isPrimeTime,
        isOffPeak: c.isOffPeak,
        isPromo45Window: c.isPromo45Window,
      });
      expect(slot!.isOffPeak).toBe(isCrewClubOffPeakDeparture(slot!.flightDate, slot!.startTime));
      expect(slot!.isPromo45Window).toBe(
        is45MinutePromoDay(slot!.flightDate) && isWithin45MinutePromoWindow(timeToMinutes(slot!.startTime))
      );
    }

    expect(israelSlotContext(null)).toBeNull();
    expect(israelSlotContext('not-a-date')).toBeNull();
  });
});

describe('Wix CLI Custom App — calculateLoyaltyDiscountIls()', () => {
  const mkClaim = (discountIls: number, upgradeId?: 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module') => ({
    packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, flightDate: '2026-11-08', promoKind: 'loyalty' as const,
    discountPercent: 0, discountIls, ...(upgradeId ? { upgradeId } : {}),
  });

  const specs = {
    captain60: servicePricingFor(CAPTAIN_60_ID)!,
    ultimate90: servicePricingFor(ULTIMATE_90_ID)!,
    discovery30: servicePricingFor(DISCOVERY_30_ID)!,
    grand120: servicePricingFor(wixServiceIdFor('pkg-grand-120')!)!,
    promo45: servicePricingFor(PROMO_45_ID)!,
    pro60: servicePricingFor(wixServiceIdFor('pkg-pro-60')!)!,
  };

  it.each<
    [keyof typeof specs, number, boolean, number, 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module' | undefined, string[], number]
  >([
    ['captain60', 690, false, 250, undefined, [], 207],
    ['discovery30', 450, true, 250, undefined, [], 225],
    ['grand120', 1200, false, 350, undefined, [], 300],
    ['promo45', 490, true, 100, undefined, [], 0],
    ['captain60', 690, false, 90, 'extra_jumpseat', [JUMPSEAT_ADDON_ID], 90],
    ['captain60', 690, false, 90, 'extra_jumpseat', [], 0],
    ['pro60', 950, true, 90, 'extra_jumpseat', [JUMPSEAT_ADDON_ID], 0],
    ['ultimate90', 850, true, 160, 'offpeak_plus_30m', [], 160],
    ['ultimate90', 850, false, 160, 'offpeak_plus_30m', [], 0],
    ['captain60', 690, true, 160, 'offpeak_plus_30m', [], 0],
    ['captain60', 690, true, 200, 'offpeak_module', [COLD_DARK_ADDON_ID], 200],
    ['captain60', 690, false, 200, 'offpeak_module', [COLD_DARK_ADDON_ID], 0],
    ['captain60', 690, true, 200, 'offpeak_module', [], 0],
  ])('enforces caps & perks for %s (offPeak=%s, upgrade=%s) -> ₪%i', (key, basePriceIls, isOffPeak, discountIls, upgradeId, bookedAddOnIds, expected) => {
    expect(calculateLoyaltyDiscountIls({ spec: specs[key], basePriceIls, isOffPeak, claim: mkClaim(discountIls, upgradeId), bookedAddOnIds })).toBe(expected);
  });
});

describe('Wix CLI Custom App — order webhook forwarder & status classification', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each<[string | undefined, string | undefined, string | null]>([
    ['PAID', undefined, 'order_paid'],
    ['FULLY_REFUNDED', undefined, 'order_refunded'],
    ['REFUNDED', undefined, 'order_refunded'],
    ['PARTIALLY_REFUNDED', undefined, null],
    ['PARTIALLY_REFUNDED', 'APPROVED', null],
    ['PARTIALLY_REFUNDED', 'CANCELED', 'order_canceled'],
    ['NOT_PAID', undefined, null],
    [undefined, undefined, null],
  ])('classifies payment status %s (order=%s) -> %s', (status, orderStatus, expected) => {
    expect(classifyPaymentStatusEvent(status, orderStatus)).toBe(expected);
  });

  it('throws on missing/non-HTTPS origin, short secret, HTTP 5xx (canceling body), or network failure', async () => {
    const order = { id: 'ord-1', paymentStatus: 'PAID' };
    for (const [origin, secret, errRe] of [
      ['', TEST_SECRET, /SIMDREAM_SITE_ORIGIN/],
      ['http://simdream.co.il', TEST_SECRET, /https:\/\//],
      ['https://simdream.co.il/bad-path', TEST_SECRET, /https:\/\//],
      ['https://simdream.co.il', 'short-secret', /WIX_BIRTHDAY_CLAIM_SECRET/],
    ] as const) {
      vi.stubEnv('SIMDREAM_SITE_ORIGIN', origin);
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', secret);
      await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(errRe);
    }

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'https://simdream.co.il');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    stubFetchRoutes([], () => ({ ok: false, status: 503, body: { cancel: cancelSpy } }) as unknown as Response);
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/HTTP 503/);
    expect(cancelSpy).toHaveBeenCalledTimes(1);

    stubFetchSequence([new Error('network timeout')]);
    await expect(forwardSimDreamOrderEvent('order_refunded', order)).rejects.toThrow(/network timeout/);
  });

  it('signs paid & reversed events with HMAC verifiable end-to-end by verifyWixLoyaltyWebhookRequest()', async () => {
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'https://simdream.co.il/');

    const fetchStub = stubFetchRoutes([], () => new Response('{"ok":true}', { status: 200 }));

    const sampleOrder = {
      id: 'ord-hmac-200',
      paymentStatus: 'PAID',
      buyerInfo: { contactId: 'contact-777', memberId: 'member-888' },
      priceSummary: { total: { amount: '850' } },
      lineItems: [{ catalogReference: { catalogItemId: ULTIMATE_90_ID }, quantity: 1, totalPriceAfterTax: { amount: '850' } }],
    };

    await forwardSimDreamOrderEvent('order_paid', sampleOrder);
    await forwardSimDreamOrderEvent('order_refunded', { ...sampleOrder, paymentStatus: 'FULLY_REFUNDED' });

    expect(fetchStub.calls[0]?.url).toBe('https://simdream.co.il/api/wix/loyalty/webhooks/order-paid');
    expect(fetchStub.calls[1]?.url).toBe('https://simdream.co.il/api/wix/loyalty/webhooks/order-reversed');

    const paid = await verifyWixLoyaltyWebhookRequest({
      rawBody: String(fetchStub.calls[0]?.init?.body ?? ''),
      headers: new Headers(fetchStub.calls[0]?.init?.headers),
      webhookConfig: null,
      claimSecret: TEST_SECRET,
    });
    expect(paid).toMatchObject({
      eventType: 'order_paid',
      orderId: 'ord-hmac-200',
      contactId: 'contact-777',
      memberId: 'member-888',
      orderTotalIls: 850,
      lineItems: [{ serviceId: ULTIMATE_90_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 850 }],
    });

    const refunded = await verifyWixLoyaltyWebhookRequest({
      rawBody: String(fetchStub.calls[1]?.init?.body ?? ''),
      headers: new Headers(fetchStub.calls[1]?.init?.headers),
      webhookConfig: null,
      claimSecret: TEST_SECRET,
    });
    expect(refunded).toMatchObject({ eventType: 'order_refunded', orderId: 'ord-hmac-200' });
  });

  it('keeps Next.js and Wix CLI schedule-grid slot normalization and interval merging in parity', async () => {
    const { mergeOpenIntervals: nextMerge, normalizeWixAvailability: nextNorm } = await import('@/lib/wix/capacity-preserving-availability');
    const { mergeOpenIntervals: cliMerge, normalizeAvailabilitySlots: cliNorm } = await import(
      '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/availability-slots'
    );
    const sameDaySlots = [
      { localStartDate: '2026-12-20T10:00:00', localEndDate: '2026-12-20T11:15:00', bookable: true },
      { localStartDate: '2026-12-20T11:00:00', localEndDate: '2026-12-20T12:15:00', bookable: true },
      { localStartDate: '2026-12-20T13:00:00', localEndDate: '2026-12-20T14:15:00', bookable: false },
      { localStartDate: '2026-12-20T22:00:00', localEndDate: '2026-12-20T23:15:00', bookable: true },
    ];
    const nextIntervals = nextNorm('pkg-captain-60', sameDaySlots.map((s) => ({
      slot: { startDate: `${s.localStartDate}Z`, endDate: `${s.localEndDate}Z` },
      localStartDate: s.localStartDate,
      localEndDate: s.localEndDate,
      bookable: s.bookable,
    })));
    const cliIntervals = cliNorm('2026-12-20', sameDaySlots, 10 * 60, 24 * 60);
    expect(cliIntervals).toEqual(nextIntervals.map(({ startMinutes, endMinutes }) => ({ startMinutes, endMinutes })));
    expect(cliMerge(cliIntervals)).toEqual(nextMerge(nextIntervals));
    // CLI helper additionally filters out next-day records when callers pass multi-day payloads.
    expect(cliNorm('2026-12-20', [
      ...sameDaySlots,
      { localStartDate: '2026-12-21T10:00:00', localEndDate: '2026-12-21T11:15:00', bookable: true },
    ], 10 * 60, 24 * 60)).toEqual(cliIntervals);
  });
});
