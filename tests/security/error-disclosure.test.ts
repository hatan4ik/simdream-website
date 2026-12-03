import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadApp, voucherCheckoutBody } from '../support/app';
import { apiRequest, bearer } from '../support/http';
import { MEMBER_TOKENS, MEMBERS, internalDetailsIn, readRaw } from './security-helpers';

const MARKER = 'internal_marker_7f3a';

afterEach(() => {
  vi.doUnmock('@/lib/wix/member-bookings');
  vi.doUnmock('@/lib/wix/gift-cards');
  vi.doUnmock('@/lib/sendgrid');
});

describe('internal failures never disclose internals to the client', () => {
  it('hides Wix member bookings failure behind a generic JSON error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/wix/member-bookings', () => ({
      listWixMemberBookings: vi.fn().mockRejectedValue(new TypeError(`Cannot read ${MARKER} at /var/task/lib/wix/member-bookings.ts:42:11`)),
    }));
    const app = await loadApp({ members: MEMBERS });
    const { GET } = await app.routes.myBookings();

    const response = await readRaw(await GET(apiRequest('/api/my-bookings', { headers: bearer(MEMBER_TOKENS.a) })));

    expect(response.status).toBe(503);
    expect(response.json).toMatchObject({ error: expect.any(String) });
    expect(response.text).not.toContain(MARKER);
    expect(internalDetailsIn(response.text)).toEqual([]);
  });

  it('hides Wix Gift Card checkout failure behind a generic JSON error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/wix/gift-cards', () => ({
      createWixGiftCardCheckout: vi.fn().mockRejectedValue(new Error(`Wix upstream error ${MARKER} at /var/task/lib/wix/gift-cards.ts:88:5`)),
    }));
    const app = await loadApp();
    const { POST } = await app.routes.checkout();

    const response = await readRaw(await POST(apiRequest('/api/checkout', { body: voucherCheckoutBody() })));

    expect(response.status).toBe(503);
    expect(response.json).toMatchObject({ error: expect.any(String) });
    expect(response.text).not.toContain(MARKER);
    expect(internalDetailsIn(response.text)).toEqual([]);
  });

  it('hides workshop inquiry mail failure behind a generic JSON error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/sendgrid', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/sendgrid')>()),
      sendWorkshopInquiryEmail: vi.fn().mockRejectedValue(new Error(`SendGrid failed ${MARKER}`)),
    }));
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const { POST } = await app.routes.workshops();

    const response = await readRaw(
      await POST(
        apiRequest('/api/workshops', {
          body: {
            companyName: 'Leak Corp',
            contactName: 'Leak',
            email: 'leak@corp.test',
            phone: '+972501234567',
            teamSize: 3,
            primaryGoal: 'leadership',
          },
        })
      )
    );

    expect(response.status).toBe(503);
    expect(response.json).toMatchObject({ error: expect.any(String) });
    expect(response.text).not.toContain(MARKER);
    expect(internalDetailsIn(response.text)).toEqual([]);
  });
});
