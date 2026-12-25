import { beforeEach, describe, expect, it, vi } from 'vitest';
import { israelToday } from '@/lib/scheduler/israel-clock';

const mocks = vi.hoisted(() => ({
  getAvailableSlots: vi.fn(),
  getWixCapacityPreservingSlots: vi.fn(),
  getWixCapacityPreservingSlotsWithSummary: vi.fn(),
}));

vi.mock('@/lib/db/store', () => ({
  store: { getAvailableSlots: mocks.getAvailableSlots },
}));
vi.mock('@/lib/wix/config', () => ({
  isWixAvailabilityAdapterEnabled: () => true,
}));
vi.mock('@/lib/wix/availability-adapter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/availability-adapter')>()),
  getWixCapacityPreservingSlots: mocks.getWixCapacityPreservingSlots,
  getWixCapacityPreservingSlotsWithSummary: mocks.getWixCapacityPreservingSlotsWithSummary,
}));

import { GET } from '@/app/api/slots/route';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';

function request(query: string, headers: Record<string, string> = {}) {
  return new Request(`https://simdream.example.test/api/slots?date=${israelToday()}&${query}`, { headers });
}

beforeEach(() => {
  mocks.getAvailableSlots.mockReset();
  mocks.getWixCapacityPreservingSlots.mockReset();
  mocks.getWixCapacityPreservingSlotsWithSummary.mockReset();
  resetInMemoryRateLimitsForTests();
});

describe('GET /api/slots package-specific Wix authority', () => {
  it('rejects malformed add-on selections and unmapped packages before reading either calendar', async () => {
    for (const query of [
      'packageId=pkg-captain-60&duration=60&addonIds=not-a-real-addon',
      'packageId=pkg-captain-60&duration=60&addonIds=addon-cold-dark,addon-cold-dark',
      'packageId=not-a-real-package&duration=60',
      'duration=60',
    ]) {
      const response = await GET(request(query));
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }

    expect(mocks.getWixCapacityPreservingSlots).not.toHaveBeenCalled();
    expect(mocks.getAvailableSlots).not.toHaveBeenCalled();
  });

  it('uses Fear of Flying’s actual Wix service path, not the generic 60-minute Captain mapping', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    const response = await GET(request('packageId=pkg-fear-of-flying-90&duration=60'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=15, stale-while-revalidate=15');
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith(israelToday(), 'pkg-fear-of-flying-90', {
      useCache: true,
    });
    expect(mocks.getAvailableSlots).not.toHaveBeenCalled();
  });

  it('translates selected native duration add-ons before querying the Wix capacity source', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    const response = await GET(request('packageId=pkg-captain-60&duration=90&addonIds=addon-cold-dark'));

    expect(response.status).toBe(200);
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith(israelToday(), 'pkg-captain-60', {
      selectedAvailabilityAddOnIds: ['3f25e6d1-1c6b-4f6a-825e-10daf5603a02'],
      useCache: true,
    });
  });

  it('reports all sellable Wix package durations when the client requests the summary so Step 2 upgrades fit', async () => {
    mocks.getWixCapacityPreservingSlotsWithSummary.mockResolvedValue({
      slots: [
        { available: false, dynamicPriceIls: 690, basePriceIls: 690 },
        { available: true, dynamicPriceIls: 0, basePriceIls: 450 },
        { available: true, dynamicPriceIls: 600, basePriceIls: 690 },
      ],
      durationAvailability: {
        30: { availableCount: 4, minPriceIls: 450 },
        45: { availableCount: 0, minPriceIls: 0 },
        60: { availableCount: 2, minPriceIls: 450 },
        90: { availableCount: 2, minPriceIls: 850 },
        120: { availableCount: 1, minPriceIls: 1090 },
      },
    });

    const response = await GET(request('packageId=pkg-captain-60&duration=60&includeEfficiency=true'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      durationAvailability: {
        30: { availableCount: 4, minPriceIls: 450 },
        60: { availableCount: 2, minPriceIls: 450 },
        90: { availableCount: 2, minPriceIls: 850 },
        120: { availableCount: 1, minPriceIls: 1090 },
      },
      wixBookingsAuthoritative: true,
    });
  });

  it('keys native add-on capacity by the upgraded duration grid the client requested', async () => {
    mocks.getWixCapacityPreservingSlotsWithSummary.mockResolvedValue({
      slots: [{ available: true, dynamicPriceIls: 850, basePriceIls: 690 }],
      durationAvailability: {
        30: { availableCount: 3, minPriceIls: 450 },
        45: { availableCount: 0, minPriceIls: 0 },
        60: { availableCount: 2, minPriceIls: 690 },
        90: { availableCount: 2, minPriceIls: 850 },
        120: { availableCount: 1, minPriceIls: 1090 },
      },
    });

    const response = await GET(
      request('packageId=pkg-captain-60&duration=90&addonIds=addon-cold-dark&includeEfficiency=true')
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      durationAvailability: { 90: { availableCount: 1, minPriceIls: 850 } },
      wixBookingsAuthoritative: true,
    });
  });

  it('fails closed instead of serving a local calendar when the direct Wix capacity read fails', async () => {
    mocks.getWixCapacityPreservingSlots.mockRejectedValue(new Error('Wix Bookings Reader unavailable'));
    mocks.getAvailableSlots.mockResolvedValue([{ startTime: '09:00' }]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await GET(request('packageId=pkg-fear-of-flying-90&duration=60'));

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(mocks.getAvailableSlots).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('Slot availability lookup failed', 'Error');
    error.mockRestore();
  });

  it('sanitizes non-Error upstream failures as well', async () => {
    mocks.getWixCapacityPreservingSlots.mockRejectedValue('reader transport failure');
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await GET(request('packageId=pkg-captain-60&duration=60'));

    expect(response.status).toBe(503);
    expect(error).toHaveBeenCalledWith('Slot availability lookup failed', 'unknown');
    error.mockRestore();
  });

  it('logs only error.name on upstream availability failures (no message or CRLF)', async () => {
    mocks.getWixCapacityPreservingSlots.mockRejectedValue(new TypeError('Wix reader unavailable\r\nforged log entry'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await GET(request('packageId=pkg-captain-60&duration=60'));

    expect(response.status).toBe(503);
    expect(error).toHaveBeenCalledWith('Slot availability lookup failed', 'TypeError');
    error.mockRestore();
  });

  it('throttles excessive Wix-mode GET /api/slots bursts from one client address', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);
    for (let i = 0; i < 25; i += 1) {
      expect((await GET(request('packageId=pkg-captain-60&duration=60', { 'x-forwarded-for': '203.0.113.55' }))).status).toBe(200);
    }
    const throttled = await GET(request('packageId=pkg-captain-60&duration=60', { 'x-forwarded-for': '203.0.113.55' }));
    expect(throttled.status).toBe(429);
  });

  it('rejects more than 2 mission add-ons and past dates with HTTP 400', async () => {
    const tooManyAddons = await GET(
      request('duration=60&addonIds=addon-extreme-airports,addon-cold-dark,addon-xwind-ifr')
    );
    expect(tooManyAddons.status).toBe(400);
    expect(tooManyAddons.headers.get('cache-control')).toBe('no-store');

    const pastDate = await GET(
      new Request('https://simdream.example.test/api/slots?date=1999-01-01&packageId=pkg-captain-60&duration=60')
    );
    expect(pastDate.status).toBe(400);
    expect(pastDate.headers.get('cache-control')).toBe('no-store');
  });

  it('enforces add-on category isolation: allows Fear of Flying + CBT Therapist and rejects cross-category combinations with HTTP 400', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    const allowed = await GET(request('packageId=pkg-fear-of-flying-90&duration=60&addonIds=addon-cbt-therapist'));
    expect(allowed.status).toBe(200);
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith(israelToday(), 'pkg-fear-of-flying-90', {
      useCache: true,
    });

    mocks.getWixCapacityPreservingSlots.mockClear();
    for (const query of [
      'packageId=pkg-captain-60&duration=60&addonIds=addon-cbt-therapist',
      'packageId=pkg-captain-60&duration=90&addonIds=addon-extra-seat',
      'packageId=pkg-fear-of-flying-90&duration=60&addonIds=addon-cold-dark',
      'packageId=pkg-pro-60&duration=60&addonIds=addon-cbt-therapist',
      'packageId=pkg-pro-60&duration=60&addonIds=addon-cold-dark',
    ]) {
      const rejected = await GET(request(query));
      expect(rejected.status, query).toBe(400);
    }
    expect(mocks.getWixCapacityPreservingSlots).not.toHaveBeenCalled();
  });

  it('filters CBT therapist slots by Sun–Thu 10:00–20:00 and >=72h window in both slots list and durationAvailability', async () => {
    // Pick a Sunday > 30 days ahead so it is guaranteed >=72h away.
    const sunday = new Date();
    sunday.setUTCDate(sunday.getUTCDate() + 35);
    while (sunday.getUTCDay() !== 0) sunday.setUTCDate(sunday.getUTCDate() + 1);
    const sundayYmd = sunday.toISOString().slice(0, 10);
    const friday = new Date(sunday);
    friday.setUTCDate(friday.getUTCDate() + 5);
    const fridayYmd = friday.toISOString().slice(0, 10);

    mocks.getWixCapacityPreservingSlotsWithSummary.mockResolvedValue({
      slots: [
        { id: 'early', startTime: '09:00', available: true, dynamicPriceIls: 850, basePriceIls: 850 },
        { id: 'valid-1', startTime: '10:00', available: true, dynamicPriceIls: 850, basePriceIls: 850 },
        { id: 'valid-2', startTime: '20:00', available: true, dynamicPriceIls: 850, basePriceIls: 850 },
        { id: 'late', startTime: '20:15', available: true, dynamicPriceIls: 850, basePriceIls: 850 },
      ],
      durationAvailability: { 60: { availableCount: 4, minPriceIls: 850 } },
    });

    const sunRes = await GET(
      new Request(
        `https://simdream.example.test/api/slots?date=${sundayYmd}&packageId=pkg-fear-of-flying-90&duration=60&addonIds=addon-cbt-therapist&includeEfficiency=true`
      )
    );
    expect(sunRes.status).toBe(200);
    const sunBody = await sunRes.json();
    expect(sunBody.slots.map((s: { id: string }) => s.id)).toEqual(['valid-1', 'valid-2']);
    expect(sunBody.durationAvailability[60]).toEqual({ availableCount: 2, minPriceIls: 850 });

    const friRes = await GET(
      new Request(
        `https://simdream.example.test/api/slots?date=${fridayYmd}&packageId=pkg-fear-of-flying-90&duration=60&addonIds=addon-cbt-therapist&includeEfficiency=true`
      )
    );
    expect(friRes.status).toBe(200);
    const friBody = await friRes.json();
    expect(friBody.slots).toEqual([]);
    expect(friBody.durationAvailability[60]).toEqual({ availableCount: 0, minPriceIls: 0 });
  });

  it('rejects mismatched explicit duration with 400 while allowing empty ?duration= for non-60m packages', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    const mismatch = await GET(request('packageId=pkg-ultimate-90&duration=60&addonIds='));
    expect(mismatch.status).toBe(400);
    expect(mocks.getWixCapacityPreservingSlots).not.toHaveBeenCalled();

    const emptyDuration = await GET(request('packageId=pkg-ultimate-90&duration='));
    expect(emptyDuration.status).toBe(200);
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith(israelToday(), 'pkg-ultimate-90', {
      useCache: true,
    });
  });
});
