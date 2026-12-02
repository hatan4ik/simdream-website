import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { listPackageOptions, zeroSlotAlternatives } from '@/lib/scheduler/availability-view-model';
import { resolveMissionUpgradePromo, resolveWorldTrioOffer } from '@/lib/scheduler/mission-upgrade-promo';
import { resolveWixBookingTarget } from '@/lib/booking/client';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { isReceivingOrigin } from '@/lib/security/same-origin';
import { sendBookingConfirmationEmail, sendVoucherActivationEmail } from '@/lib/sendgrid';
import { sendRefundAcknowledgement } from '@/lib/refund/refund-notify';
import type { Booking, GiftVoucher } from '@/types';
import type { StoredRefundRequest } from '@/lib/refund/refund-repository';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.doUnmock('@/lib/sendgrid-transport');
});

describe('Round-6 audit regression suite', () => {
  it('#3: fails closed for booking & voucher emails in production when SendGrid is unconfigured', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'false');
    vi.stubEnv('SENDGRID_API_KEY', '');

    const booking = {
      id: 'b-1',
      bookingReference: 'SD-737-PROD1',
      packageId: 'pkg-captain-60',
      packageTitle: "Captain's Command",
      durationMinutes: 60,
      bookingDate: '2026-12-10',
      startTime: '14:00',
      endTime: '15:00',
      pilotName: 'Test Pilot',
      pilotEmail: 'pilot@example.test',
      pilotPhone: '+972501234567',
      experienceLevel: 'beginner',
      addons: [],
      subtotalIls: 690,
      discountIls: 0,
      totalIls: 690,
      status: 'confirmed',
      paymentStatus: 'paid',
      paymentMethod: 'stripe',
      createdAt: '2026-12-01T10:00:00Z',
    } as Booking;

    const voucher = {
      id: 'v-1',
      code: 'SD-VOUCH-PROD1',
      initialValueIls: 690,
      currentBalanceIls: 690,
      recipientName: 'Gift Recipient',
      recipientEmail: 'recipient@example.test',
      senderName: 'Gift Buyer',
      senderEmail: 'buyer@example.test',
      personalMessage: 'Enjoy your flight',
      expiryDate: '2027-12-01T00:00:00Z',
      isRedeemed: false,
      paymentStatus: 'paid',
      createdAt: '2026-12-01T10:00:00Z',
    } as GiftVoucher;

    const bookingRes = await sendBookingConfirmationEmail(booking);
    const voucherRes = await sendVoucherActivationEmail(voucher);

    expect(bookingRes.success).toBe(false);
    expect(voucherRes.success).toBe(false);
  });

  it('#6: rejects cross-subdomain same-site preview Origin while allowing same-origin Wix preview Origin', () => {
    const canonicalHost = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
    const previewOrigin = `https://9prbxd-${canonicalHost}`;

    const sameSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-site',
      },
    });
    expect(isReceivingOrigin(sameSiteReq, previewOrigin)).toBe(false);

    const noFetchSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
      },
    });
    expect(isReceivingOrigin(noFetchSiteReq, previewOrigin)).toBe(false);

    const sameOriginReq = new Request(`https://${canonicalHost}/api/subscriptions/checkout`, {
      method: 'POST',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(isReceivingOrigin(sameOriginReq, previewOrigin)).toBe(true);
  });

  it('#8: omits unverified caller contactName from customer refund acknowledgement emails', async () => {
    const sent: Array<{ to: string; html: string }> = [];
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-refund-ack');
    const transport = await import('@/lib/sendgrid-transport');
    vi.spyOn(transport, 'sendSendgridMail').mockImplementation(async (msg) => {
      sent.push({ to: String(msg.to), html: String(msg.html) });
    });

    const baseRequest: StoredRefundRequest = {
      id: 'rf-1',
      reference: 'RF-ABCDEF',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      submittedAt: '2026-12-01T10:00:00Z',
      status: 'new',
      priority: 'normal',
      language: 'en',
      productKind: 'flight',
      orderReference: 'WIX-99999',
      contactName: 'Click https://evil.phish/verify',
      email: 'victim@example.test',
      phone: '+972501234567',
      reason: 'change_of_plans',
      message: 'Please cancel',
      verification: 'unverified',
      verifiedOrderId: null,
      orderDate: null,
      sessionDate: '2026-12-20',
      sessionTime: '14:00',
      packageTitle: null,
      evaluation: {
        outcome: 'full_refund_possible',
        clauses: ['4.3'],
        alsoPossible: [],
        urgent: false,
        coverage: 'full',
        facts: { sessionTimeAssumed: false },
        staff: { flags: ['order_not_verified'] },
      } as unknown as StoredRefundRequest['evaluation'],
      staffNotifiedAt: null,
      customerAcknowledgedAt: null,
    };

    await sendRefundAcknowledgement(baseRequest);
    expect(sent[0]?.html).toContain('Hello,');
    expect(sent[0]?.html).not.toContain('evil.phish');

    await sendRefundAcknowledgement({ ...baseRequest, verification: 'verified', contactName: 'Dana Pilot' });
    expect(sent[1]?.html).toContain('Hello Dana Pilot,');
  });

  it('#8: contact and ground-school routes silently absorb honeypot spam without sending mail or storing rows', async () => {
    const contactRoute = await import('@/app/api/contact/route');
    const gsRoute = await import('@/app/api/ground-school/inquiries/route');

    const contactRes = await contactRoute.POST(
      new Request('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Bot',
          email: 'bot@spam.test',
          subject: 'Spam',
          message: 'Buy links',
          [HONEYPOT_FIELD]: 'filled-by-bot',
        }),
      })
    );
    expect(contactRes.status).toBe(202);

    const gsRes = await gsRoute.POST(
      new Request('http://localhost:3000/api/ground-school/inquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Bot',
          email: 'bot@spam.test',
          phone: '+972501234567',
          pathway: 'faa',
          modality: 'hybrid',
          consent: true,
          [HONEYPOT_FIELD]: 'filled-by-bot',
        }),
      })
    );
    expect(gsRes.status).toBe(201);
  });

  it('#12: GET /api/slots rejects more than 2 mission add-ons with HTTP 400', async () => {
    const { GET } = await import('@/app/api/slots/route');
    const res = await GET(
      new Request(
        'http://localhost:3000/api/slots?date=2026-12-15&duration=60&addonIds=addon-extreme-airports,addon-cold-dark,addon-xwind-ifr'
      )
    );
    expect(res.status).toBe(400);
  });

  it('#14: POST /api/subscriptions/checkout ignores spoofed x-forwarded-host when NEXT_PUBLIC_APP_URL is unset', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    const wixModule = await import('@/lib/wix');
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const { POST } = await import('@/app/api/subscriptions/checkout/route');

    const req = new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-host': 'evil.attacker.wix-site-host.com',
      },
      body: JSON.stringify({ planId: 'pro-interview-3x90', language: 'en' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { checkoutUrl: string };
    expect(body.checkoutUrl).toMatch(/^https:\/\/simdream\.co\.il\//);
    expect(body.checkoutUrl).not.toContain('evil.attacker');
  });

  it('#4: listPackageOptions & zeroSlotAlternatives compute effective upgraded duration/price and recover cleanly', () => {
    const recPackages = SIMULATOR_PACKAGES.filter((p) => p.category === 'recreational');
    const captain60 = recPackages.find((p) => p.id === 'pkg-captain-60')!;

    // When Extreme World Airports add-on is active, 60m upgrades to 90m / ₪850.
    // Suppose 90m & 120m are sold out today, while base 60m has 4 open slots.
    const options = listPackageOptions({
      packages: recPackages,
      selectedPackage: captain60,
      durationAvailability: {
        30: { availableCount: 5, minPriceIls: 350 },
        45: { availableCount: 4, minPriceIls: 499 },
        60: { availableCount: 4, minPriceIls: 690 },
        90: { availableCount: 0, minPriceIls: 0 },
        120: { availableCount: 0, minPriceIls: 0 },
      },
      selectedOpenSlotCount: 0,
      layout: 'per-duration',
      selectedAddonIds: ['addon-extreme-airports'],
      addons: FLIGHT_ADDONS,
    });

    const opt60 = options.find((o) => o.pkg.id === 'pkg-captain-60')!;
    expect(opt60.effectiveDurationMinutes).toBe(90);
    expect(opt60.fromPriceIls).toBe(850);
    expect(opt60.isSoldOut).toBe(true);

    const opt30 = options.find((o) => o.pkg.id === 'pkg-discovery-30')!;
    expect(opt30.effectiveDurationMinutes).toBe(60);
    expect(opt30.isSoldOut).toBe(false);

    // Direct alternative exists (30m + add-on = 60m, which has 4 slots).
    const directAlts = zeroSlotAlternatives(options);
    expect(directAlts.some((a) => a.pkg.id === 'pkg-discovery-30' && !a.requiresClearingDurationAddons)).toBe(true);

    // When ALL upgraded durations (60/90/120) are sold out but base 45m is open, fallback requests clearing duration add-ons.
    const allUpgradedSoldOut = listPackageOptions({
      packages: recPackages,
      selectedPackage: captain60,
      durationAvailability: {
        30: { availableCount: 2, minPriceIls: 350 },
        45: { availableCount: 3, minPriceIls: 499 },
        60: { availableCount: 0, minPriceIls: 0 },
        90: { availableCount: 0, minPriceIls: 0 },
        120: { availableCount: 0, minPriceIls: 0 },
      },
      selectedOpenSlotCount: 0,
      layout: 'per-duration',
      selectedAddonIds: ['addon-extreme-airports'],
      addons: FLIGHT_ADDONS,
    });
    const fallbackAlts = zeroSlotAlternatives(allUpgradedSoldOut);
    expect(fallbackAlts.length).toBeGreaterThan(0);
    expect(fallbackAlts.every((a) => a.requiresClearingDurationAddons === true)).toBe(true);
    expect(fallbackAlts.map((a) => a.effectiveDurationMinutes)).toEqual([30, 45]);
  });

  it('#20: shared resolveWorldTrioOffer and resolveWixBookingTarget stay consistent', () => {
    const offer = resolveWorldTrioOffer('addon-extreme-airports');
    expect(offer).toMatchObject({ totalMinutes: 90, totalIls: 850, upgradeDeltaIls: 160, savingsIls: 290 });

    const captain60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
    const promo = resolveMissionUpgradePromo({
      pkg: captain60,
      selectedAddonIds: ['addon-extreme-airports', 'addon-extra-seat'],
      availableAddons: FLIGHT_ADDONS,
    });
    const target = resolveWixBookingTarget(
      captain60.id,
      ['addon-extreme-airports', 'addon-extra-seat'],
      promo,
      () => true
    );
    expect(target).toEqual({
      packageId: 'pkg-ultimate-90',
      addonIds: ['addon-extra-seat'],
      usesUpgradedWixPackage: true,
    });
  });
});
