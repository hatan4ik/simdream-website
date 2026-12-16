import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, bearer, readJson } from '../support/http';
import { errorBody, expectContract } from './contracts';

const PRIVATE_NO_STORE = 'private, no-store';
const MEMBERS = {
  'token-ada': { id: 'member-ada', email: 'ada@pilots.test', emailVerified: true, fullName: 'Ada Lovelace' },
  'token-grace': { id: 'member-grace', email: 'grace@pilots.test', emailVerified: true, fullName: 'Grace Hopper' },
  'token-unverified': { id: 'member-unverified', email: 'unverified@pilots.test', emailVerified: false },
} satisfies Record<string, VerifiedMemberIdentity>;

const listWixMemberBookingsMock = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock('@/lib/wix/member-bookings', () => ({
  listWixMemberBookings: (...args: unknown[]) => listWixMemberBookingsMock(...args),
}));

async function myBookings(app: TestApp, headers: Record<string, string>) {
  const { GET } = await app.routes.myBookings();
  return readJson(await GET(apiRequest('/api/my-bookings', { headers })));
}

afterEach(() => {
  listWixMemberBookingsMock.mockReset().mockResolvedValue([]);
});

describe('GET /api/my-bookings (Wix Site Members)', () => {
  it('returns the verified Wix member bookings privately', async () => {
    const sample = [
      {
        id: 'wix-b1',
        bookingReference: 'SD-1001',
        packageId: 'pkg-captain-60',
        packageTitle: "Captain's Command",
        durationMinutes: 60,
        bookingDate: '2026-12-13',
        startTime: '10:00',
        endTime: '11:00',
        pilotName: 'Ada Lovelace',
        pilotEmail: 'ada@pilots.test',
        pilotPhone: '',
        experienceLevel: 'beginner',
        addons: [],
        subtotalIls: 690,
        discountIls: 0,
        totalIls: 690,
        status: 'confirmed',
        paymentStatus: 'paid',
        paymentMethod: 'wix',
        source: 'wix',
        createdAt: '2026-12-01T10:00:00Z',
      },
    ];
    listWixMemberBookingsMock.mockResolvedValueOnce(sample);
    const app = await loadApp({ reuseModules: true, members: MEMBERS });

    const response = await myBookings(app, bearer('token-ada'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(response.body).toEqual(sample);
  });

  it('refuses an unverified or email-less member with 403 emailNotConfirmed', async () => {
    const app = await loadApp({
      reuseModules: true,
      members: {
        ...MEMBERS,
        'token-no-email': { id: 'member-no-email', email: '', emailVerified: false },
      },
    });

    for (const token of ['token-unverified', 'token-no-email']) {
      const response = await myBookings(app, bearer(token));
      expect(response.status).toBe(403);
      expect(response.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(response.body).toEqual({
        error: 'Confirm your email address to access member purchases.',
        code: 'emailNotConfirmed',
      });
    }
  });

  it.each([
    { name: 'no credentials', headers: {} },
    { name: 'an unknown bearer token', headers: bearer('token-revoked') },
    { name: 'a spoofed demo header', headers: { 'x-simdream-demo-email': 'pilot@simdream.co.il' } },
  ])('answers 401 to $name', async ({ headers }) => {
    const app = await loadApp({ reuseModules: true, members: MEMBERS });

    const response = await myBookings(app, headers);

    expect(response.status).toBe(401);
    expect(expectContract(errorBody, response.body).error).toBe('Authentication required.');
  });
});
