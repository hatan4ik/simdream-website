import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { isWithin45MinutePromoWindow } from '@/lib/scheduler/promo-45-window';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import {
  createWixBirthdayPricingClaim,
  encodeBase64Url,
  issuePromotionClaim,
} from '@/lib/wix/birthday-pricing-claim';
import { WIX_ADDON_PRODUCT_IDS, WIX_STORES_APP_ID, wixServiceIdFor } from '@/lib/wix/catalog';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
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
  classifyPaymentStatusEvent,
  forwardSimDreamOrderEvent,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/order-webhook-forwarder';

const TEST_SECRET = 'simdream-cli-parity-test-secret-0123456789abcdef';
const CAPTAIN_60_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_ID = wixServiceIdFor('pkg-ultimate-90')!;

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
  });
});

describe('Wix CLI Custom App — verifyClaimToken() & contact identity binding', () => {
  it('verifies valid birthday (10% and 15%) and loyalty claims minted by Next.js', async () => {
    const identityKeys = await birthdayClaimIdentityKeys(
      { email: 'Pilot@SimDream.co.il', phone: '050-123-4567' },
      TEST_SECRET
    );

    const bday15 = await createWixBirthdayPricingClaim({
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-20',
      birthdayMonth: 12,
      birthdayDay: 18,
      discountPercent: 15,
      identityKeys,
      secret: TEST_SECRET,
    });
    const verified15 = await verifyClaimToken(bday15, TEST_SECRET);
    expect(verified15).toEqual({
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-20',
      promoKind: 'birthday',
      discountPercent: 15,
      identityKeys,
    });

    const bday10 = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_ID,
      flightDate: '2026-12-20',
      birthdayMonth: 12,
      birthdayDay: 18,
      discountPercent: 10,
      identityKeys,
      secret: TEST_SECRET,
    });
    expect(await verifyClaimToken(bday10, TEST_SECRET)).toMatchObject({ promoKind: 'birthday', discountPercent: 10 });

    const loyalty = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-20',
      discountIls: 160,
      holdId: 'hold-abc-123',
      upgradeId: 'offpeak_plus_30m',
      identityKeys,
      secret: TEST_SECRET,
    });
    expect(await verifyClaimToken(loyalty, TEST_SECRET)).toEqual({
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-20',
      promoKind: 'loyalty',
      discountPercent: 0,
      discountIls: 160,
      holdId: 'hold-abc-123',
      upgradeId: 'offpeak_plus_30m',
      identityKeys,
    });

    await expect(contactMatchesIdentityKeys({ email: 'pilot@simdream.co.il' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '+972-50-123-4567' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '00972501234567' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '+972-050-123-4567' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '00972-050-123-4567' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '00501234567' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(false);
    await expect(contactMatchesIdentityKeys({ email: 'other@example.com', phone: '0529999999' }, verified15?.identityKeys, TEST_SECRET)).resolves.toBe(false);

    // Reverse parity: claim minted with international +972-50-123-4567 matches 00972 / +972-050 / local 050 forms
    const intlKeys = await birthdayClaimIdentityKeys({ email: 'other-email@example.com', phone: '+972-50-123-4567' }, TEST_SECRET);
    await expect(contactMatchesIdentityKeys({ phone: '00972501234567' }, intlKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '+972-050-123-4567' }, intlKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '050-123-4567' }, intlKeys, TEST_SECRET)).resolves.toBe(true);
    const landlineKeys = await birthdayClaimIdentityKeys({ email: 'other-email@example.com', phone: '03-555-1234' }, TEST_SECRET);
    await expect(contactMatchesIdentityKeys({ phone: '0097235551234' }, landlineKeys, TEST_SECRET)).resolves.toBe(true);
    await expect(contactMatchesIdentityKeys({ phone: '+972-03-555-1234' }, landlineKeys, TEST_SECRET)).resolves.toBe(true);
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
    packageId: 'pkg-captain-60',
    serviceId: CAPTAIN_60_ID,
    flightDate: '2026-11-08',
    promoKind: 'loyalty' as const,
    discountPercent: 0,
    discountIls,
    ...(upgradeId ? { upgradeId } : {}),
  });

  it('enforces peak 30%, off-peak 50%, ₪300 cap, and add-on-bound Cockpit Perks', () => {
    const captain60 = servicePricingFor(CAPTAIN_60_ID)!;
    const ultimate90 = servicePricingFor(ULTIMATE_90_ID)!;
    const discovery30 = servicePricingFor(wixServiceIdFor('pkg-discovery-30')!)!;
    const grand120 = servicePricingFor(wixServiceIdFor('pkg-grand-120')!)!;
    const promo45 = servicePricingFor(wixServiceIdFor('pkg-promo-45')!)!;
    const pro60 = servicePricingFor(wixServiceIdFor('pkg-pro-60')!)!;
    const jumpseatId = WIX_NATIVE_ADDON_ENTRIES['addon-extra-seat'].id;
    const coldDarkId = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;

    // Fixed-shekel caps
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: false, claim: mkClaim(250), bookedAddOnIds: [] })).toBe(207);
    expect(calculateLoyaltyDiscountIls({ spec: discovery30, basePriceIls: 450, isOffPeak: true, claim: mkClaim(250), bookedAddOnIds: [] })).toBe(225);
    expect(calculateLoyaltyDiscountIls({ spec: grand120, basePriceIls: 1200, isOffPeak: false, claim: mkClaim(350), bookedAddOnIds: [] })).toBe(300);
    expect(calculateLoyaltyDiscountIls({ spec: promo45, basePriceIls: 490, isOffPeak: true, claim: mkClaim(100), bookedAddOnIds: [] })).toBe(0);

    // Add-on-bound Cockpit Perks
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: false, claim: mkClaim(90, 'extra_jumpseat'), bookedAddOnIds: [jumpseatId] })).toBe(90);
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: false, claim: mkClaim(90, 'extra_jumpseat'), bookedAddOnIds: [] })).toBe(0);
    expect(calculateLoyaltyDiscountIls({ spec: pro60, basePriceIls: 950, isOffPeak: true, claim: mkClaim(90, 'extra_jumpseat'), bookedAddOnIds: [jumpseatId] })).toBe(0);
    expect(calculateLoyaltyDiscountIls({ spec: ultimate90, basePriceIls: 850, isOffPeak: true, claim: mkClaim(160, 'offpeak_plus_30m'), bookedAddOnIds: [] })).toBe(160);
    expect(calculateLoyaltyDiscountIls({ spec: ultimate90, basePriceIls: 850, isOffPeak: false, claim: mkClaim(160, 'offpeak_plus_30m'), bookedAddOnIds: [] })).toBe(0);
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: true, claim: mkClaim(160, 'offpeak_plus_30m'), bookedAddOnIds: [] })).toBe(0);
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: true, claim: mkClaim(200, 'offpeak_module'), bookedAddOnIds: [coldDarkId] })).toBe(200);
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: false, claim: mkClaim(200, 'offpeak_module'), bookedAddOnIds: [coldDarkId] })).toBe(0);
    expect(calculateLoyaltyDiscountIls({ spec: captain60, basePriceIls: 690, isOffPeak: true, claim: mkClaim(200, 'offpeak_module'), bookedAddOnIds: [] })).toBe(0);
  });
});

describe('Wix CLI Custom App — order webhook forwarder & status classification', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('classifies PAID, FULLY_REFUNDED, and REFUNDED only (never PARTIALLY_REFUNDED)', () => {
    expect(classifyPaymentStatusEvent('PAID')).toBe('order_paid');
    expect(classifyPaymentStatusEvent('FULLY_REFUNDED')).toBe('order_refunded');
    expect(classifyPaymentStatusEvent('REFUNDED')).toBe('order_refunded');
    expect(classifyPaymentStatusEvent('PARTIALLY_REFUNDED')).toBeNull();
    expect(classifyPaymentStatusEvent('NOT_PAID')).toBeNull();
    expect(classifyPaymentStatusEvent(undefined)).toBeNull();
  });

  it('throws on missing/non-HTTPS origin, short secret, HTTP 5xx (canceling body), or network failure', async () => {
    const order = { id: 'ord-1', paymentStatus: 'PAID' };
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', '');
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/SIMDREAM_SITE_ORIGIN/);

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'http://simdream.co.il');
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/https:\/\//);

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'https://simdream.co.il/bad-path');
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/https:\/\//);

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'https://simdream.co.il');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', 'short-secret');
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/WIX_BIRTHDAY_CLAIM_SECRET/);

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, body: { cancel: cancelSpy } }));
    await expect(forwardSimDreamOrderEvent('order_paid', order)).rejects.toThrow(/HTTP 503/);
    expect(cancelSpy).toHaveBeenCalledTimes(1);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network timeout')));
    await expect(forwardSimDreamOrderEvent('order_refunded', order)).rejects.toThrow(/network timeout/);
  });

  it('signs paid & reversed events with HMAC verifiable end-to-end by verifyWixLoyaltyWebhookRequest()', async () => {
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', 'https://simdream.co.il/');

    const calls: Array<{ url: string; headers: Headers; body: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), headers: new Headers(init?.headers), body: String(init?.body ?? '') });
        return new Response('{"ok":true}', { status: 200 });
      })
    );

    const sampleOrder = {
      id: 'ord-hmac-200',
      paymentStatus: 'PAID',
      buyerInfo: { contactId: 'contact-777', memberId: 'member-888' },
      priceSummary: { total: { amount: '850' } },
      lineItems: [{ catalogReference: { catalogItemId: ULTIMATE_90_ID }, quantity: 1, totalPriceAfterTax: { amount: '850' } }],
    };

    await forwardSimDreamOrderEvent('order_paid', sampleOrder);
    await forwardSimDreamOrderEvent('order_refunded', { ...sampleOrder, paymentStatus: 'FULLY_REFUNDED' });

    expect(calls[0].url).toBe('https://simdream.co.il/api/wix/loyalty/webhooks/order-paid');
    expect(calls[1].url).toBe('https://simdream.co.il/api/wix/loyalty/webhooks/order-reversed');

    const paid = await verifyWixLoyaltyWebhookRequest({
      rawBody: calls[0].body,
      headers: calls[0].headers,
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
      rawBody: calls[1].body,
      headers: calls[1].headers,
      webhookConfig: null,
      claimSecret: TEST_SECRET,
    });
    expect(refunded).toMatchObject({ eventType: 'order_refunded', orderId: 'ord-hmac-200' });
  });
});
