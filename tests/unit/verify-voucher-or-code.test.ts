import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyCodeWithWixCart } from '@/lib/wix/verify-voucher-or-code';
import type { WixBrowserClient } from '@/lib/wix/booking-checkout-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('verifyCodeWithWixCart (/vouchers bottom verification drawer)', () => {
  it('validates a Wix Gift Card (8AQMJWNT1V5RK98D), extracts available balance, and removes the gift card', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const client: WixBrowserClient = {
      fetchWithAuth: vi.fn(async (input, init) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        calls.push({ url, body });

        if (url === 'https://www.wixapis.com/ecom/v2/carts') {
          return jsonResponse({ cart: { id: 'probe-cart-1' } });
        }
        if (url.endsWith('/add-gift-card')) {
          return jsonResponse({
            cart: {
              paymentInfo: {
                giftCards: [{ id: 'gc-1', obfuscatedCode: '****K98D' }],
              },
            },
          });
        }
        if (url.endsWith('/calculate')) {
          return jsonResponse({
            summary: {
              priceSummary: { total: { amount: '2000' } },
              paymentSummary: {
                giftCards: [{ giftCardId: 'gc-1', redeemAmount: { amount: '1000' } }],
              },
            },
          });
        }
        if (url.endsWith('/remove-gift-card')) {
          return jsonResponse({ cart: { paymentInfo: { giftCards: [] } } });
        }
        return jsonResponse({}, 404);
      }),
    };

    const res = await verifyCodeWithWixCart('8AQMJWNT1V5RK98D', client);
    expect(res).toEqual({
      kind: 'wix-gift-card',
      code: '****K98D',
      currentBalanceIls: 1000,
      isActive: true,
    });
    expect(calls.some((c) => c.url.endsWith('/remove-gift-card'))).toBe(true);
    expect(JSON.stringify(res)).not.toContain('8AQMJWNT1V5RK98D');
  });

  it('validates a 100% service Wix Coupon (100-OFF) and returns percentageOff + discountIls + isActive', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    let couponAdded = false;
    const client: WixBrowserClient = {
      fetchWithAuth: vi.fn(async (input, init) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        calls.push({ url, body });

        if (url === 'https://www.wixapis.com/ecom/v2/carts') {
          return jsonResponse({ cart: { id: 'probe-cart-2' } });
        }
        if (url.endsWith('/add-gift-card')) {
          return jsonResponse({ message: 'Invalid gift card' }, 400);
        }
        if (url.endsWith('/add-coupon')) {
          couponAdded = true;
          return jsonResponse({
            cart: {
              coupons: [{ id: 'coupon-1', code: '100-OFF' }],
              tcAppliedDiscounts: [
                {
                  discountType: 'SPECIFIC_ITEMS',
                  coupon: {
                    id: 'coupon-1',
                    code: '100-OFF',
                    percentage: '100',
                    amount: { amount: '690' },
                  },
                },
              ],
            },
          });
        }
        if (url.endsWith('/calculate')) {
          return jsonResponse({
            cart: {
              tcAppliedDiscounts: couponAdded
                ? [
                    {
                      discountType: 'SPECIFIC_ITEMS',
                      coupon: {
                        id: 'coupon-1',
                        code: '100-OFF',
                        percentage: '100',
                        amount: { amount: '690' },
                      },
                    },
                  ]
                : [],
            },
            summary: {
              priceSummary: {
                discount: { amount: '0' },
                total: { amount: couponAdded ? '1310' : '2000' },
              },
            },
          });
        }
        if (url.endsWith('/remove-coupon')) {
          return jsonResponse({ cart: { coupons: [] } });
        }
        return jsonResponse({}, 404);
      }),
    };

    const res = await verifyCodeWithWixCart('100-OFF', client);
    expect(res).toEqual({
      kind: 'wix-coupon',
      code: '100-OFF',
      discountIls: 690,
      percentageOff: 100,
      isActive: true,
    });
    expect(calls.some((c) => c.url.endsWith('/remove-coupon'))).toBe(true);
  });

  it('adds the selected package when creating the service appointment probe for a Wix coupon', async () => {
    const browserFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('/api/slots?')) {
        const params = new URL(url, 'https://simdream.example.test').searchParams;
        if (params.get('packageId') !== 'pkg-captain-60') return jsonResponse({}, 400);
        return jsonResponse([{ startTime: '10:00', available: true }]);
      }
      if (url === '/api/wix/bookings/checkout') {
        return jsonResponse({
          slotAvailability: {
            serviceId: 'service-60',
            scheduleId: 'schedule-1',
            localStartDate: '2099-05-10T10:00:00',
            localEndDate: '2099-05-10T11:00:00',
          },
          timeZone: 'Asia/Jerusalem',
          location: { id: 'location-1', locationType: 'BUSINESS' },
          paymentOptions: { online: true },
        });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('window', {});
    vi.stubGlobal('fetch', browserFetch);

    const cartBodies: unknown[] = [];
    const client: WixBrowserClient = {
      fetchWithAuth: vi.fn(async (input, init) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        if (url === 'https://www.wixapis.com/bookings/v2/bookings') return jsonResponse({ booking: { id: 'probe-booking' } });
        if (url === 'https://www.wixapis.com/ecom/v2/carts') {
          cartBodies.push(body);
          return jsonResponse({ cart: { id: 'probe-cart-service' } });
        }
        if (url.endsWith('/add-gift-card')) return jsonResponse({ message: 'Invalid gift card' }, 400);
        if (url.endsWith('/add-coupon')) return jsonResponse({ cart: { coupons: [{ id: 'coupon-1', code: '100-OFF' }] } });
        if (url.endsWith('/calculate')) {
          return jsonResponse({
            cart: {
              tcAppliedDiscounts: [
                {
                  coupon: { id: 'coupon-1', code: '100-OFF', percentage: '100', amount: { amount: '690' } },
                },
              ],
            },
            summary: { priceSummary: { discount: { amount: '690' } } },
          });
        }
        if (url.endsWith('/remove-coupon')) return jsonResponse({ cart: { coupons: [] } });
        return jsonResponse({}, 404);
      }),
    };

    await expect(verifyCodeWithWixCart('100-OFF', client)).resolves.toMatchObject({ kind: 'wix-coupon', isActive: true });
    expect(browserFetch.mock.calls[0]?.[0]).toMatch(/packageId=pkg-captain-60/);
    expect(cartBodies).toContainEqual(
      expect.objectContaining({
        catalogItems: expect.arrayContaining([
          expect.objectContaining({ catalogReference: { appId: '13d21c63-b5ec-5912-8397-c3a5ddb27a97', catalogItemId: 'probe-booking' } }),
        ]),
      })
    );
  });

  it('returns null when neither Gift Card nor Coupon is accepted by Wix Cart V2', async () => {
    const client: WixBrowserClient = {
      fetchWithAuth: vi.fn(async (input) => {
        const url = String(input);
        if (url === 'https://www.wixapis.com/ecom/v2/carts') {
          return jsonResponse({ cart: { id: 'probe-cart-3' } });
        }
        if (url.endsWith('/calculate')) {
          return jsonResponse({ summary: { priceSummary: { total: { amount: '2000' } } } });
        }
        return jsonResponse({ message: 'Not found' }, 400);
      }),
    };

    await expect(verifyCodeWithWixCart('INVALID-CODE', client)).resolves.toBeNull();
  });
});
