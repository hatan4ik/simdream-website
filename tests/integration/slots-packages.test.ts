import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { collectKeys, createVoucherFundedBooking, EMPTY_DAY, getSlots } from './api-helpers';
import {
  DURATION_KEYS,
  errorBody,
  expectContract,
  packageList,
  simulatorPackage,
  slotList,
  slotsWithEfficiency,
} from './contracts';

const RESERVED_MINUTES: Record<number, number> = { 20: 45, 30: 45, 45: 60, 60: 75, 90: 105, 120: 150 };
const SLOTS_PARAMETER_ERROR = 'Use a valid YYYY-MM-DD date and supported duration.';

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Operating window from AGENTS.md, derived independently of the scheduler. */
function operatingWindow(date: string): { open: number; close: number; weekday: number } {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { open: 9 * 60, close: 24 * 60, weekday };
}

async function slotsResponse(app: TestApp, query: string) {
  const { GET } = await app.routes.slots();
  return readJson(await GET(apiRequest(`/api/slots${query}`)));
}

async function packagesResponse(app: TestApp, query = '') {
  const { GET } = await app.routes.packages();
  return readJson(await GET(apiRequest(`/api/packages${query}`)));
}

/**
 * The route consumes the Wix port rather than reaching the public network in
 * integration tests. Each test below exercises the production fallback policy
 * with deterministic Bookings answers.
 */
function mockWixAvailabilityPort() {
  const list = vi.fn();
  const intersect = vi.fn();
  const wixOnly = vi.fn();
  vi.doMock('@/lib/wix', () => ({
    isWixAvailabilityAdapterEnabled: () => true,
    listWixBookableSlotsForDuration: list,
    intersectKantorovichSlotsWithWix: intersect,
    getWixBackedKantorovichSlots: wixOnly,
  }));
  return { list, intersect, wixOnly };
}

afterEach(() => {
  vi.doUnmock('@/lib/wix');
});

describe('GET /api/slots', () => {
  it('returns contract-valid slots whose times follow the requested duration and reserved buffer', async () => {
    const app = await loadApp();

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    expect(response.status).toBe(200);
    const slots = expectContract(slotList, response.body);
    expect(slots.some((slot) => slot.available)).toBe(true);
    for (const slot of slots) {
      expect(slot).toMatchObject({ date: EMPTY_DAY.sunday, durationMinutes: 60, totalReservedMinutes: 75 });
      expect(toMinutes(slot.endTime) - toMinutes(slot.startTime)).toBe(60);
      expect(toMinutes(slot.reservedEndTime) - toMinutes(slot.startTime)).toBe(75);
    }
  });

  it('defaults to 60-minute slots when no duration is given', async () => {
    const app = await loadApp();

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}`);

    expect(response.status).toBe(200);
    const durations = new Set(expectContract(slotList, response.body).map((slot) => slot.durationMinutes));
    expect([...durations]).toEqual([60]);
  });

  it.each([
    { name: 'a missing date', query: '?duration=60' },
    { name: 'an unpadded date', query: '?date=2026-12-1&duration=60' },
    { name: 'a date with a time part', query: '?date=2026-12-13T10:00&duration=60' },
    { name: 'an unsupported duration', query: `?date=${EMPTY_DAY.sunday}&duration=25` },
    { name: 'the workshop duration', query: `?date=${EMPTY_DAY.sunday}&duration=240` },
    { name: 'a non-numeric duration', query: `?date=${EMPTY_DAY.sunday}&duration=abc` },
    { name: 'a zero duration', query: `?date=${EMPTY_DAY.sunday}&duration=0` },
  ])('rejects $name with 400', async ({ query }) => {
    const app = await loadApp();

    const response = await slotsResponse(app, query);

    expect(response.status).toBe(400);
    expect(expectContract(errorBody, response.body).error).toBe(SLOTS_PARAMETER_ERROR);
  });

  it('adds the public capacity report and duration availability when includeEfficiency=true', async () => {
    const app = await loadApp();

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);

    expect(response.status).toBe(200);
    const body = expectContract(slotsWithEfficiency, response.body);
    expect(body.efficiency).toMatchObject({
      date: EMPTY_DAY.sunday,
      dayOfWeek: 0,
      operatingWindow: '09:00 – 24:00',
      totalFundMinutes: 900,
      bookedMinutes: 0,
      freeValidMinutes: 900,
      isZeroWasteCompliant: true,
    });
    expect(body.slots).toEqual(await getSlots(app, EMPTY_DAY.sunday, 60));
  });

  it('reflects a new booking in the public capacity report', async () => {
    const app = await loadApp();
    await createVoucherFundedBooking(app, { date: EMPTY_DAY.sunday });

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=30&includeEfficiency=true`);

    expect(response.status).toBe(200);
    const { efficiency } = expectContract(slotsWithEfficiency, response.body);
    expect(efficiency).toMatchObject({ bookedMinutes: 45, pureFlightMinutes: 30, turnaroundMinutes: 15 });
    expect(efficiency.timelineBlocks.filter((block) => block.type === 'booked')).toHaveLength(1);
  });

  it('reports duration availability that agrees with the slot list of every duration', async () => {
    const app = await loadApp();
    await createVoucherFundedBooking(app, { date: EMPTY_DAY.sunday });

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);

    const { durationAvailability } = expectContract(slotsWithEfficiency, response.body);
    for (const key of DURATION_KEYS) {
      const open = (await getSlots(app, EMPTY_DAY.sunday, Number(key))).filter((slot) => slot.available);
      expect(durationAvailability[key], `duration ${key}`).toEqual({
        availableCount: open.length,
        minPriceIls: open.length ? Math.min(...open.map((slot) => slot.dynamicPriceIls)) : 0,
      });
    }
  });

  it('keeps customer names and contact details out of the public efficiency report (API-1)', async () => {
    const app = await loadApp();
    const customer = { pilotName: 'Zelda Contractprobe', pilotEmail: 'zelda.probe@pilots.test', pilotPhone: '+972500000777' };
    await createVoucherFundedBooking(app, { date: EMPTY_DAY.sunday, ...customer });

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);

    expect(response.status).toBe(200);
    const body = expectContract(slotsWithEfficiency, response.body);
    expect(body.efficiency.bookedMinutes).toBeGreaterThan(0);
    const keys = collectKeys(body);
    for (const privateKey of ['pilotEmail', 'pilotPhone', 'stripePaymentIntentId', 'userId', 'voucherCode']) {
      expect(keys.has(privateKey), privateKey).toBe(false);
    }
    const text = JSON.stringify(body);
    for (const value of Object.values(customer)) expect(text).not.toContain(value);
  });

  it('marks every Saturday 45-minute promo departure unavailable because the promotion runs Sun–Tue only', async () => {
    const app = await loadApp();

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.saturday}&duration=45&includeEfficiency=true`);

    const { slots, durationAvailability } = expectContract(slotsWithEfficiency, response.body);
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(slot).toMatchObject({ available: false, disabledReason: 'promo_days_only', isPrimeTime: true });
    }
    expect(durationAvailability['45']).toEqual({ availableCount: 0, minPriceIls: 0 });
  });

  it('opens the Friday 15:15 departure to a 60-minute flight in the extended business window', async () => {
    const app = await loadApp();

    const closer = (await getSlots(app, EMPTY_DAY.friday, 60)).find((slot) => slot.startTime === '15:15');

    expect(closer).toMatchObject({ available: true, reservedEndTime: '16:30' });
  });

  it('retains the Friday 15:45 departure on the 30-minute flight cadence', async () => {
    const app = await loadApp();

    const closer = (await getSlots(app, EMPTY_DAY.friday, 30)).find((slot) => slot.startTime === '15:45');

    expect(closer).toMatchObject({
      available: true,
      smartRecommendation: null,
      blockPeriod: 'afternoon',
      reservedEndTime: '16:30',
    });
  });

  it('only offers open departures inside the operating window of their weekday (property)', async () => {
    const app = await loadApp();
    const firstEmptyDay = Date.UTC(2026, 11, 8);
    // 328 days after 8 Dec 2026 is 1 Nov 2027, the last day of the one-year horizon from DEFAULT_TEST_NOW.
    const date = fc
      .integer({ min: 0, max: 328 })
      .map((offset) => new Date(firstEmptyDay + offset * 86_400_000).toISOString().slice(0, 10));
    const duration = fc.constantFrom(30, 45, 60, 90, 120);

    await fc.assert(
      fc.asyncProperty(date, duration, async (day, minutes) => {
        const slots = await getSlots(app, day, minutes);
        const { open, close, weekday } = operatingWindow(day);
        const offered = slots.filter((slot) => slot.available);
        const promoForbidden = minutes === 45 && weekday > 2;

        expect(offered.length > 0).toBe(!promoForbidden);
        for (const slot of offered) {
          expect(slot.date).toBe(day);
          expect(slot.totalReservedMinutes).toBe(RESERVED_MINUTES[minutes]);
          expect(toMinutes(slot.startTime)).toBeGreaterThanOrEqual(open);
          expect(toMinutes(slot.startTime) + slot.totalReservedMinutes).toBeLessThanOrEqual(close);
          if (minutes === 45) {
            expect(toMinutes(slot.startTime)).toBeGreaterThanOrEqual(10 * 60);
            expect(toMinutes(slot.startTime)).toBeLessThanOrEqual(18 * 60);
          }
        }
      }),
      { numRuns: 120 }
    );
  });

  it('rejects a calendar-invalid date with 400 (API-7)', async () => {
    const app = await loadApp();

    const response = await slotsResponse(app, '?date=2026-02-30&duration=60');

    expect(response.status).toBe(400);
    expectContract(errorBody, response.body);
  });

  it('serves the last day of the one-year horizon and rejects the day after it', async () => {
    const app = await loadApp();

    const last = await slotsResponse(app, '?date=2027-11-01&duration=60');
    const beyond = await slotsResponse(app, '?date=2027-11-02&duration=60');

    expect(last.status).toBe(200);
    expect(beyond.status).toBe(400);
    expect(expectContract(errorBody, beyond.body).error).toBe(
      'Flights can be booked up to one year ahead. Please choose an earlier date.'
    );
  });

  it('lists departures that already left today (Israel time) as unavailable (API-3)', async () => {
    const app = await loadApp({ now: '2026-12-13T16:00:00+02:00' });

    const slots = await getSlots(app, '2026-12-13', 30);

    const elapsed = slots.filter((slot) => slot.startTime < '16:00');
    expect(elapsed.length).toBeGreaterThan(0);
    expect(elapsed.filter((slot) => slot.available).map((slot) => slot.startTime)).toEqual([]);
  });

  it('answers an internal failure with a generic error and no stack trace (API-9)', async () => {
    const app = await loadApp();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(app.store, 'getAvailableSlots').mockRejectedValue(
      new Error('connect ECONNREFUSED 10.0.0.12:5432 (postgres://simdream@db.internal)')
    );

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    // Any 5xx is acceptable (the remediation suggests 503); only the body shape is pinned.
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(response.status).toBeLessThan(600);
    expectContract(errorBody, response.body);
    expect(JSON.stringify(response.body)).not.toMatch(/ECONNREFUSED|db\.internal|\.ts:\d+/);
  });

  it('intersects the local calendar with live Wix availability when both sources are reachable', async () => {
    const wix = mockWixAvailabilityPort();
    const app = await loadApp();
    const localSlots = await app.store.getAvailableSlots(EMPTY_DAY.sunday, 60);
    const onlyFirstDeparture = localSlots.map((slot, index) => ({ ...slot, available: index === 0 && slot.available }));
    wix.list.mockResolvedValue([{ localStartDate: `${EMPTY_DAY.sunday}T10:00:00`, localEndDate: `${EMPTY_DAY.sunday}T11:00:00` }]);
    wix.wixOnly.mockResolvedValue(onlyFirstDeparture);

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(onlyFirstDeparture);
    expect(wix.wixOnly).toHaveBeenCalledWith(EMPTY_DAY.sunday, 60, expect.any(Array));
  });

  it('uses the Wix-backed canonical grid when local persistence is unavailable', async () => {
    const wix = mockWixAvailabilityPort();
    const app = await loadApp();
    const wixOnlySlots = (await app.store.getAvailableSlots(EMPTY_DAY.sunday, 60)).map((slot, index) => ({
      ...slot,
      available: index === 0,
    }));
    vi.spyOn(app.store, 'getAvailableSlots').mockRejectedValue(new Error('Supabase unavailable'));
    wix.list.mockResolvedValue([{ localStartDate: `${EMPTY_DAY.sunday}T10:00:00`, localEndDate: `${EMPTY_DAY.sunday}T11:00:00` }]);
    wix.wixOnly.mockResolvedValue(wixOnlySlots);

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(wixOnlySlots);
    expect(wix.wixOnly).toHaveBeenCalledWith(EMPTY_DAY.sunday, 60, expect.any(Array));
  });

  it('preserves local availability if the non-authoritative Wix read is temporarily unavailable', async () => {
    const wix = mockWixAvailabilityPort();
    const app = await loadApp();
    const localSlots = await app.store.getAvailableSlots(EMPTY_DAY.sunday, 60);
    wix.list.mockRejectedValue(new Error('Wix unavailable'));

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(localSlots);
  });

  it('retains the verified local efficiency report when both calendars are reachable', async () => {
    const wix = mockWixAvailabilityPort();
    const app = await loadApp();
    const localSlots = await app.store.getAvailableSlots(EMPTY_DAY.sunday, 60);
    wix.list.mockResolvedValue([{ localStartDate: `${EMPTY_DAY.sunday}T10:00:00`, localEndDate: `${EMPTY_DAY.sunday}T11:00:00` }]);
    wix.wixOnly.mockResolvedValue(localSlots);

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('efficiency');
    expect(response.body).toMatchObject({
      efficiency: { date: EMPTY_DAY.sunday, isZeroWasteCompliant: true },
    });
  });

  it('fails closed and omits a fake efficiency report if neither availability source can provide it', async () => {
    const wix = mockWixAvailabilityPort();
    const app = await loadApp();
    const representativeSlot = (await app.store.getAvailableSlots(EMPTY_DAY.sunday, 60))[0];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(app.store, 'getAvailableSlots').mockRejectedValue(new Error('Supabase unavailable'));
    vi.spyOn(app.store, 'getDailyEfficiencyReport').mockRejectedValue(new Error('Supabase unavailable'));
    wix.list.mockResolvedValue([{ localStartDate: `${EMPTY_DAY.sunday}T10:00:00`, localEndDate: `${EMPTY_DAY.sunday}T11:00:00` }]);
    wix.wixOnly.mockResolvedValue([
      {
        ...representativeSlot,
        available: true,
        dynamicPriceIls: 0,
        basePriceIls: 444,
      },
    ]);

    const wixOnlyResponse = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);
    expect(wixOnlyResponse.status).toBe(200);
    expect(wixOnlyResponse.body).toMatchObject({
      slots: [{ available: true, dynamicPriceIls: 0, basePriceIls: 444 }],
      durationAvailability: {
        30: { availableCount: 1, minPriceIls: 444 },
        45: { availableCount: 1, minPriceIls: 444 },
        60: { availableCount: 1, minPriceIls: 444 },
        90: { availableCount: 1, minPriceIls: 444 },
        120: { availableCount: 1, minPriceIls: 444 },
      },
    });
    expect(wixOnlyResponse.body).not.toHaveProperty('efficiency');

    wix.list.mockRejectedValue(new Error('Wix unavailable'));
    const failedResponse = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);
    expect(failedResponse.status).toBe(503);
    expect(failedResponse.body).toEqual({ error: 'Availability is temporarily unavailable.' });

    wix.list.mockRejectedValue('Wix unavailable without an Error object');
    const nonErrorFailure = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);
    expect(nonErrorFailure.status).toBe(503);
    expect(nonErrorFailure.body).toEqual({ error: 'Availability is temporarily unavailable.' });
  });
});

describe('GET /api/packages', () => {
  it('lists the whole catalogue under the package contract with unique ids and slugs', async () => {
    const app = await loadApp();

    const response = await packagesResponse(app);

    expect(response.status).toBe(200);
    const packages = expectContract(packageList, response.body);
    expect(packages.map((pkg) => pkg.id)).toEqual(app.seed.SIMULATOR_PACKAGES.map((pkg) => pkg.id));
    expect(new Set(packages.map((pkg) => pkg.slug)).size).toBe(packages.length);
  });

  it.each(['recreational', 'training', 'fear_of_flying', 'corporate'] as const)(
    'filters the catalogue by category=%s',
    async (category) => {
      const app = await loadApp();

      const response = await packagesResponse(app, `?category=${category}`);

      expect(response.status).toBe(200);
      const packages = expectContract(packageList, response.body);
      const expected = app.seed.SIMULATOR_PACKAGES.filter((pkg) => pkg.category === category).map((pkg) => pkg.id);
      expect(expected.length).toBeGreaterThan(0);
      expect(packages.map((pkg) => pkg.id)).toEqual(expected);
    }
  );

  it('lists exactly the three PRO tiers under the training category', async () => {
    const app = await loadApp();

    const response = await packagesResponse(app, '?category=training');

    expect(response.status).toBe(200);
    const packages = expectContract(packageList, response.body);

    expect(packages.map((pkg) => [pkg.durationMinutes, pkg.priceIls])).toEqual([
      [60, 950],
      [90, 1285],
      [120, 1590],
    ]);
  });

  it('returns an empty list for an unknown category', async () => {
    const app = await loadApp();

    const response = await packagesResponse(app, '?category=spaceflight');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns a single package by slug', async () => {
    const app = await loadApp();

    const response = await packagesResponse(app, '?slug=captains-command-60');

    expect(response.status).toBe(200);
    expect(expectContract(simulatorPackage, response.body)).toMatchObject({ id: 'pkg-captain-60', durationMinutes: 60 });
  });

  it('returns 404 for an unknown slug', async () => {
    const app = await loadApp();

    const response = await packagesResponse(app, '?slug=concorde-supersonic');

    expect(response.status).toBe(404);
    expect(expectContract(errorBody, response.body).error).toBe('Package not found');
  });
});
