import { describe, expect, it, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { generateKeyPair, exportSPKI, SignJWT } from 'jose';
import { wixSubscriptionBookingPackageForPlan } from '@/lib/wix/subscription-redemption';
import { proxy } from '@/proxy';
import {
  appendWixMissionSummaryToNote,
  buildWixCheckoutDraftKey,
  buildWixMissionNotes,
} from '@/lib/booking/client/wix-checkout-draft';
import { verifiedWixBirthdayPricingBooking } from '@/lib/wix/birthday-pricing-provider-auth';
import { adminBookingPatchSchema } from '@/lib/validation';
import { reconcileCatalog, type WixService } from '@/lib/wix/bookings';
import { matchLiveWixPlan, type WixPlan } from '@/lib/wix/plans';
import { planWixBackendProvisioning } from '@/lib/wix/backend-blueprint';
import { WIX_SERVICE_IDS } from '@/lib/wix/catalog';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { describeClientAddressHeaders } from '@/lib/security/client-address-diagnostic';

const REQUEST_LANGUAGE_HEADER = 'x-simdream-locale';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Round-5 audit fixes', () => {
  it('#1: resolves staging PRO plan UUIDs and falls back to lane-aware plan name matching', () => {
    expect(wixSubscriptionBookingPackageForPlan('ab72ed1e-afee-4c33-982a-e0a09aa9c98a')).toBe('pkg-pro-90');
    expect(wixSubscriptionBookingPackageForPlan('db5603ee-daa2-40be-8e7f-a80ada04d55b')).toBe('pkg-pro-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Airline Interview Prep 3x90 PRO')).toBe('pkg-pro-90');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Airline Interview Prep 5x60 PRO')).toBe('pkg-pro-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Flight Foundations 5x60')).toBe('pkg-captain-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Advanced Captain 5x90')).toBe('pkg-ultimate-90');
  });

  it('#2: proxy strips forged x-simdream-locale on root URLs while preserving its own locale rewrite pass', async () => {
    const forged = new NextRequest('https://simdream.co.il/experiences', {
      headers: {
        [REQUEST_LANGUAGE_HEADER]: 'en',
        'x-simdream-locale-mark': 'forged-token',
      },
    });
    const forgedRes = await proxy(forged);
    expect(forgedRes.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBeNull();

    // Simulate Next.js pass 1 (/en -> /) followed by pass 2 (/) with the rewritten request headers.
    const pass1Res = await proxy(new NextRequest('https://simdream.co.il/en'));
    const pass1Locale = pass1Res.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`);
    const pass1Mark = pass1Res.headers.get('x-middleware-request-x-simdream-locale-mark');
    expect(pass1Locale).toBe('en');
    expect(pass1Mark).toBeTruthy();

    const pass2Res = await proxy(
      new NextRequest('https://simdream.co.il/', {
        headers: {
          [REQUEST_LANGUAGE_HEADER]: pass1Locale!,
          'x-simdream-locale-mark': pass1Mark!,
        },
      })
    );
    expect(pass2Res.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBe('en');
  });

  it('#3: adventure intent flows into Wix draft key, booking notes, and cart note', () => {
    const baseInput = {
      packageId: 'pkg-captain-60',
      selectedDate: '2026-12-10',
      slotId: 'slot-1000',
      pilotName: 'Avi',
      pilotEmail: 'avi@example.com',
      pilotPhone: '+972501234567',
      notes: '',
      birthdayValue: '',
    };
    expect(buildWixCheckoutDraftKey({ ...baseInput, selectedAdventureId: 'adv-dead-sea' })).not.toBe(
      buildWixCheckoutDraftKey(baseInput)
    );
    expect(
      buildWixMissionNotes('Window seat', [], undefined, [], undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Window seat | Adventure: adv-dead-sea (Dead Sea Low Pass)');
    expect(
      appendWixMissionSummaryToNote('Consent ok', [], undefined, [], undefined, undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Consent ok | Adventure: adv-dead-sea (Dead Sea Low Pass)');
  });

  it('#4: /api/subscriptions/checkout derives https Wix host in production when NEXT_PUBLIC_APP_URL is unset and rejects spoofed hosts', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'true');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const { POST } = await import('@/app/api/subscriptions/checkout/route');

    const wixReq = new NextRequest('http://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/api/subscriptions/checkout', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
        origin: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
      },
      body: JSON.stringify({ planId: 'pro-interview-3x90', language: 'en' }),
    });
    const wixRes = await POST(wixReq);
    const wixBody = (await wixRes.json()) as { checkoutUrl: string };
    expect(wixRes.status).toBe(200);
    expect(wixBody.checkoutUrl).toMatch(/^https:\/\/headless-ciwstxzqhgf-hatan4ik-1408\.wix-site-host\.com\/en\/contact\?/);

    const evilReq = new NextRequest('https://evil.example/api/subscriptions/checkout', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'evil.example',
        origin: 'https://evil.example',
      },
      body: JSON.stringify({ planId: 'pro-interview-3x90', language: 'en' }),
    });
    const evilRes = await POST(evilReq);
    const evilBody = (await evilRes.json()) as { checkoutUrl: string };
    expect(evilBody.checkoutUrl).toMatch(/^https:\/\/simdream\.co\.il\/en\/contact\?/);
  });

  it('#8: verifiedWixBirthdayPricingBooking tolerates up to 30s clock skew on iat and rejects >30s', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const spki = await exportSPKI(publicKey);
    const now = new Date('2026-12-01T12:00:00Z');
    const nowSec = Math.floor(now.getTime() / 1_000);
    const config = {
      enabled: true,
      claimFieldId: '11111111-2222-4333-8444-555555555555',
      claimSecret: 's'.repeat(32),
      providerAppId: 'app-id-123',
      providerPublicKey: spki,
    };
    const booking = { id: 'b-1' };

    const skewedOk = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(config.providerAppId)
      .setIssuedAt(nowSec + 15)
      .setExpirationTime(nowSec + 120)
      .sign(privateKey);
    await expect(verifiedWixBirthdayPricingBooking(skewedOk, config, now)).resolves.toEqual(booking);

    const skewedTooFar = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(config.providerAppId)
      .setIssuedAt(nowSec + 60)
      .setExpirationTime(nowSec + 120)
      .sign(privateKey);
    await expect(verifiedWixBirthdayPricingBooking(skewedTooFar, config, now)).resolves.toBeNull();
  });

  it('#14: adminBookingPatchSchema rejects cancelling and rescheduling in the same PATCH', () => {
    expect(adminBookingPatchSchema.safeParse({ id: 'b-1', status: 'cancelled', startTime: '10:00' }).success).toBe(false);
    expect(adminBookingPatchSchema.safeParse({ id: 'b-1', status: 'cancelled' }).success).toBe(true);
    expect(adminBookingPatchSchema.safeParse({ id: 'b-1', startTime: '10:00' }).success).toBe(true);
  });

  it('#15: reconcileCatalog compares decimal prices numerically, plans stay lane-isolated, and partial resource pool is exposed', () => {
    const services: WixService[] = SIMULATOR_PACKAGES.slice(0, 9).map((pkg) => ({
      id: WIX_SERVICE_IDS[pkg.id]!,
      name: pkg.title,
      type: 'APPOINTMENT',
      hidden: false,
      schedule: { availabilityConstraints: { sessionDurations: [pkg.durationMinutes] } },
      payment: { fixed: { price: { value: `${pkg.priceIls}.00`, currency: 'ILS' } } },
      serviceResources: [{ resourceTypeId: 'sim-resource-type-1' }],
    }));

    const mismatches = reconcileCatalog(services).filter((m) => m.field === 'price');
    expect(mismatches).toEqual([]);

    const plan = planWixBackendProvisioning({ services, plans: [], giftCardProducts: [] });
    expect(plan.sharedCapacityResourceTypeIds).toEqual(['sim-resource-type-1']);
    expect(plan.sharedCapacityResourceAligned).toBe(false);

    const plans: WixPlan[] = [
      { id: 'archived-pro', name: 'Airline Interview Prep 5x60 PRO', status: 'ARCHIVED', buyable: false },
      { id: 'consumer-5x60', name: 'Flight Foundations 5x60', status: 'ACTIVE', buyable: true },
      { id: 'pro-5x60', name: 'Airline Interview Prep 5x60 PRO', status: 'ACTIVE', buyable: true },
    ];
    const matchedPro = matchLiveWixPlan(
      { priceIls: 4165, sessions: 5, sessionMinutes: 60, audience: 'pro' },
      plans
    );
    expect(matchedPro?.id).toBe('pro-5x60');
  });

  it('#20: describeClientAddressHeaders reports 0 entries for blank forwarding headers', () => {
    const headers = new Headers({ 'x-forwarded-for': '   ' });
    const report = describeClientAddressHeaders(headers, {}, { expected: null, spoof: null });
    expect(report.headers['x-forwarded-for'].entries).toBe(0);
    expect(report.headers['x-forwarded-for'].validAddress).toBe(false);
  });
});
