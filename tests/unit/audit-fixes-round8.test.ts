import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import {
  resetWixGiftCardProductsCacheForTests,
  resolveWixGiftCardVariant,
  WIX_GIFT_CARD_PRODUCT_ID,
} from '@/lib/wix/gift-cards';
import * as wixClientModule from '@/lib/wix/client';
import { resetRefundRequestsForTests, submitRefundRequest } from '@/lib/refund/refund-service';
import * as refundNotify from '@/lib/refund/refund-notify';

describe('Round-8 audit fixes (#0–#11)', () => {
  beforeEach(() => {
    resetInMemoryRateLimitsForTests();
    resetWixGiftCardProductsCacheForTests();
    resetRefundRequestsForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('#0: hasStoredWixMemberSession matches real @wix/sdk lowercase TokenRole.MEMBER', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: { getItem: (key: string) => store.get(key) ?? null },
    });
    const { hasStoredWixMemberSession, WIX_MEMBER_TOKENS_KEY } = await import('@/lib/wix/member-client-config');

    store.set(
      WIX_MEMBER_TOKENS_KEY,
      JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9999999999 }, refreshToken: { value: 'ref', role: 'member' } })
    );
    expect(hasStoredWixMemberSession()).toBe(true);

    store.set(
      WIX_MEMBER_TOKENS_KEY,
      JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9999999999 }, refreshToken: { value: 'ref', role: 'visitor' } })
    );
    expect(hasStoredWixMemberSession()).toBe(false);
  });

  it('#1: full-value coupon after Gift Card drops ghost Gift Card credit to 0', async () => {
    const { applyWixCoupon } = await import('@/lib/wix/booking-checkout-client');
    const fetchWithAuth = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            cart: {
              coupons: [{ id: 'cpn-100', code: '100-OFF' }],
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            summary: {
              priceSummary: { discount: { amount: '690' }, total: { amount: '0' } },
              paymentSummary: {
                giftCards: [{ redeemAmount: { amount: '0' } }],
                totalAfterGiftCards: { amount: '0' },
              },
            },
          }),
          { status: 200 }
        )
      );

    const result = await applyWixCoupon({ fetchWithAuth }, 'cart-1', '100-OFF', 690);
    expect(result.price).toEqual({ discountIls: 690, totalIls: 0, giftCardAppliedIls: 0 });
  });

  it('#2: unconfigured client-IP header widens rate limits to shared ceiling in production', () => {
    expect(shouldUseSharedRateLimit('203.0.113.10', { NODE_ENV: 'production' })).toBe(true);
    expect(
      shouldUseSharedRateLimit('203.0.113.10', {
        NODE_ENV: 'production',
        RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip',
      })
    ).toBe(false);
    expect(shouldUseSharedRateLimit('unknown-client', { NODE_ENV: 'test' })).toBe(true);
    expect(shouldUseSharedRateLimit('203.0.113.10', { NODE_ENV: 'test' })).toBe(false);
  });

  it('#3: pkg-ultimate-90 (850 ILS) resolves live 850 preset when present and falls back cleanly to customAmount', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');
    const spy = vi
      .spyOn(wixClientModule, 'wixPost')
      .mockResolvedValueOnce({
        giftCardProducts: [
          {
            id: WIX_GIFT_CARD_PRODUCT_ID,
            name: 'SimDream Gift Card',
            presetVariants: [{ id: 'live-850-uuid', price: { amount: '850' } }],
          },
        ],
      });

    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: 'live-850-uuid',
    });

    resetWixGiftCardProductsCacheForTests();
    spy.mockResolvedValueOnce({ giftCardProducts: [] });
    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: null,
    });
  });

  it('#6: member-client-config never leaks live staging appId in local or test sandbox builds', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', '');
    vi.stubEnv('NEXT_DIST_DIR', '');
    vi.stubEnv('NEXT_PUBLIC_SANDBOX_RUNTIME', 'local');

    const localCfg = await import('@/lib/wix/member-client-config');
    expect(localCfg.getWixBrowserClientId()).toBeUndefined();
    expect(localCfg.isWixBrowserClientConfigured()).toBe(false);

    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_SANDBOX_RUNTIME', 'test');
    const testCfg = await import('@/lib/wix/member-client-config');
    expect(testCfg.getWixBrowserClientId()).toBe('00000000-0000-4000-8000-000000000000');
    expect(testCfg.isWixBrowserClientConfigured()).toBe(true);
  });

  it('#7: proxy sets X-Robots-Tag noindex on *.wix-site-host.com previews and omits it on simdream.co.il', async () => {
    const { proxy } = await import('@/proxy');
    const previewRes = await proxy(
      new NextRequest('https://headless-preview.wix-site-host.com/en/book', {
        headers: { host: 'headless-preview.wix-site-host.com' },
      })
    );
    expect(previewRes.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');

    const prodRes = await proxy(
      new NextRequest('https://simdream.co.il/book', {
        headers: { host: 'simdream.co.il' },
      })
    );
    expect(prodRes.headers.get('x-robots-tag')).toBeNull();
  });

  it('#8: concurrent-pending double-click on submitRefundRequest returns duplicate without sharing Promises, sends email once, and cleans up on failure', async () => {
    vi.spyOn(refundNotify, 'isRefundMailConfigured').mockReturnValue(true);
    let releaseStaffMail!: (ok: boolean) => void;
    let staffEntered!: () => void;
    const staffStarted = new Promise<void>((resolve) => {
      staffEntered = resolve;
    });
    const staffSpy = vi.spyOn(refundNotify, 'sendRefundStaffNotice').mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          releaseStaffMail = resolve;
          staffEntered();
        })
    );
    const ackSpy = vi.spyOn(refundNotify, 'sendRefundAcknowledgement').mockResolvedValue(true);

    const submission = {
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      productKind: 'flight' as const,
      reason: 'change_of_plans' as const,
      orderReference: 'SD-737-ORDER123',
      contactName: 'Aviad Pilot',
      email: 'aviad@example.com',
      phone: '+972541234567',
      language: 'en' as const,
      acceptedTruth: true as const,
      acceptedRules: true as const,
    };

    const first = submitRefundRequest(submission, new Date('2026-12-03T10:00:00Z'));
    await staffStarted;

    // Second request arrives while first is still pending: resolves immediately without awaiting first's Promise.
    const r2 = await submitRefundRequest(submission, new Date('2026-12-03T10:00:01Z'));
    expect(r2.duplicate).toBe(true);
    expect(r2.acknowledged).toBe(false);

    releaseStaffMail(true);
    const r1 = await first;
    expect(staffSpy).toHaveBeenCalledTimes(1);
    expect(ackSpy).toHaveBeenCalledTimes(1);
    expect(r1.reference).toBe(r2.reference);
    expect(r1.duplicate).toBe(false);
    expect(r1.acknowledged).toBe(true);

    // If sendRefundStaffNotice fails, the pending entry is deleted so a retry succeeds.
    const retrySubmission = {
      ...submission,
      clientRequestId: '22222222-2222-4222-8222-222222222222',
    };
    staffSpy.mockRejectedValueOnce(new Error('transient smtp error')).mockResolvedValueOnce(true);
    await expect(submitRefundRequest(retrySubmission, new Date('2026-12-03T10:05:00Z'))).rejects.toThrow(
      'transient smtp error'
    );
    const retried = await submitRefundRequest(retrySubmission, new Date('2026-12-03T10:05:05Z'));
    expect(retried.duplicate).toBe(false);
  });

  it('#8b: same clientRequestId with a different email or orderReference does not collide or leak receipt', async () => {
    vi.spyOn(refundNotify, 'isRefundMailConfigured').mockReturnValue(true);
    const staffSpy = vi.spyOn(refundNotify, 'sendRefundStaffNotice').mockResolvedValue(true);
    vi.spyOn(refundNotify, 'sendRefundAcknowledgement').mockResolvedValue(true);

    const base = {
      clientRequestId: '33333333-3333-4333-8333-333333333333',
      productKind: 'flight' as const,
      reason: 'change_of_plans' as const,
      orderReference: 'SD-737-ORDER123',
      contactName: 'Aviad Pilot',
      email: 'aviad@example.com',
      phone: '+972541234567',
      language: 'en' as const,
      acceptedTruth: true as const,
      acceptedRules: true as const,
    };

    const first = await submitRefundRequest(base, new Date('2026-12-03T10:00:00Z'));
    const differentEmail = await submitRefundRequest(
      { ...base, email: 'other@example.com' },
      new Date('2026-12-03T10:00:05Z')
    );
    const differentOrder = await submitRefundRequest(
      { ...base, orderReference: 'SD-737-ORDER999' },
      new Date('2026-12-03T10:00:10Z')
    );

    expect(first.duplicate).toBe(false);
    expect(differentEmail.duplicate).toBe(false);
    expect(differentOrder.duplicate).toBe(false);
    expect(new Set([first.reference, differentEmail.reference, differentOrder.reference]).size).toBe(3);
    expect(staffSpy).toHaveBeenCalledTimes(3);
  });

  it('#9: past dates are rejected with 400 on Wix-mode /api/slots and POST /api/wix/bookings/checkout', async () => {
    vi.stubEnv('WIX_AVAILABILITY_ADAPTER_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');

    const { GET: slotsGet } = await import('@/app/api/slots/route');
    const slotsRes = await slotsGet(
      new Request('https://simdream.co.il/api/slots?date=1999-01-01&packageId=pkg-captain-60&duration=60')
    );
    expect(slotsRes.status).toBe(400);

    const { POST: checkoutPost } = await import('@/app/api/wix/bookings/checkout/route');
    const checkoutRes = await checkoutPost(
      new Request('https://simdream.co.il/api/wix/bookings/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' },
        body: JSON.stringify({ packageId: 'pkg-captain-60', bookingDate: '1999-01-01', startTime: '10:00' }),
      })
    );
    expect(checkoutRes.status).toBe(400);
  });

  it('#10: GET /api/my-bookings throttles burst requests and sets private, no-store on errors', async () => {
    const { GET } = await import('@/app/api/my-bookings/route');
    const headers = { 'x-forwarded-for': '203.0.113.55' };
    const first = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(first.status).toBe(401);
    expect(first.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 1; i < 30; i += 1) {
      expect((await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }))).status).toBe(401);
    }
    const throttled = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });

  it('#12: appendWixMissionSummaryToNote preserves mission add-ons and requested route ahead of long pilot notes', async () => {
    const { appendWixMissionSummaryToNote } = await import('@/lib/booking/client/wix-checkout-draft');
    const longPilotNote = 'A'.repeat(900);
    const result = appendWixMissionSummaryToNote(
      'Consent ok',
      ['addon-classical-eu'],
      { id: 'route-israel-home-skies', airports: [{ icao: 'LLBG' }, { icao: 'LLHA' }] },
      [{ id: 'addon-classical-eu', name: 'Classical Europe Trio' }],
      90,
      longPilotNote
    );
    expect(result).toBeTruthy();
    expect(result!.length).toBeLessThanOrEqual(1000);
    expect(result).toContain('Requested route: route-israel-home-skies');
    expect(result).toContain('Promo Upgrade (90m) Add-ons: Classical Europe Trio');
    expect(result!.indexOf('Requested route:')).toBeLessThan(result!.indexOf('Pilot note:'));
  });

  it('#19: sendSendgridMail strips newlines from email subjects to avoid SendGrid 400 errors', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-value');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);

    const { sendSendgridMail } = await import('@/lib/sendgrid-transport');
    await sendSendgridMail({
      to: 'desk@simdream.co.il',
      from: 'info@simdream.co.il',
      subject: 'Workshop\r\nAcme\nAviation',
      html: '<p>Hello</p>',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body)) as { subject: string };
    expect(body.subject).toBe('Workshop Acme Aviation');
  });
});
