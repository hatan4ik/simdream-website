import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getWixBackedKantorovichSlots } from '@/lib/wix/availability-adapter';
import { calculateWixBookingPrice, type WixBirthdayPricingProviderConfig } from '@/lib/wix/birthday-pricing-server';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { minutesToTime, timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import type { WixTimeSlot } from '@/lib/wix/bookings';

// Wix is the only thing replaced: its availability read.
const wix = vi.hoisted(() => ({ listWixAvailability: vi.fn() }));
vi.mock('@/lib/wix/bookings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/bookings')>()),
  listWixAvailability: wix.listWixAvailability,
}));

// A Sunday, the day the owner reported: a 60-minute flight at 09:00 reserves the simulator until 10:15.
const DATE = '2026-12-27';
const BOOKED_0900: Array<[string, string]> = [['09:00', '10:15']];
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: 'a4722fd0-b7a0-4df0-b01d-b9b81f01bd11',
  claimSecret: 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes',
  providerAppId: 'b4722fd0-b7a0-4df0-b01d-b9b81f01bd11',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nnot-used-in-price-unit-tests\n-----END PUBLIC KEY-----',
};
const DURATIONS: Readonly<Record<string, number>> = {
  'pkg-discovery-30': 30,
  'pkg-promo-45': 45,
  'pkg-captain-60': 60,
  'pkg-ultimate-90': 90,
  'pkg-assessment-prep-120': 120,
  // Sold on their own Wix services; the calendar lists them from the consumer service of the same length.
  'pkg-pro-60': 60,
  'pkg-pro-90': 90,
  'pkg-fear-of-flying-90': 60,
};
const EVERY_FIVE_MINUTES = Array.from({ length: 180 }, (_, index) => minutesToTime(9 * 60 + index * 5));

/** What Wix lists: every 5-minute start whose flight plus the 15-minute turnaround clears every booking. */
function wixStarts(blocks: Array<[string, string]>, durationMinutes: number): WixTimeSlot[] {
  const out: WixTimeSlot[] = [];
  for (let start = 9 * 60; start + durationMinutes <= 24 * 60; start += 5) {
    const clear = blocks.every(
      ([from, to]) => start + durationMinutes + 15 <= timeToMinutes(from) || start >= timeToMinutes(to)
    );
    if (!clear) continue;
    out.push({
      localStartDate: `${DATE}T${minutesToTime(start)}:00`,
      localEndDate: `${DATE}T${minutesToTime(start + durationMinutes)}:00`,
      bookable: true,
    });
  }
  return out;
}

function wixHolds(blocks: Array<[string, string]>) {
  wix.listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => {
    const packageId = Object.keys(DURATIONS).find((id) => wixServiceIdFor(id) === serviceId)!;
    return { timeSlots: wixStarts(blocks, DURATIONS[packageId]!), timeZone: 'Asia/Jerusalem' };
  });
}

// Israel is UTC+2 in December.
const booking = (packageId: string, time: string, status = 'CREATED') => ({
  status,
  bookedEntity: { slot: { serviceId: wixServiceIdFor(packageId)!, startDate: `${DATE}T${time}:00+02:00` } },
});

const price = (packageId: string, time: string, status?: string) =>
  calculateWixBookingPrice(booking(packageId, time, status), { config: CONFIG });

const calendar = async (durationMinutes: number, blocks: Array<[string, string]>) =>
  (await getWixBackedKantorovichSlots(DATE, durationMinutes, wixStarts(blocks, durationMinutes)))
    .filter((slot) => slot.available)
    .map((slot) => slot.startTime);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T06:00:00Z'));
  // The provider fully configured, as on staging.
  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CONFIG.claimFieldId);
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CONFIG.claimSecret);
  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', CONFIG.providerAppId);
  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', CONFIG.providerPublicKey);
  wix.listWixAvailability.mockReset();
  wixHolds(BOOKED_0900);
});

describe('dynamic start times while the Wix pricing provider is active', () => {
  it('offers 90 minutes from 10:15 after a 09:00-10:00 booking', async () => {
    expect((await calendar(90, BOOKED_0900))[0]).toBe('10:15');
  });

  it('prices that 10:15 booking at the standard 90-minute price', async () => {
    await expect(price('pkg-ultimate-90', '10:15')).resolves.toMatchObject({ ok: true, calculatedPrice: 850 });
  });

  it('prices exactly the starts the calendar offers, for every package', async () => {
    for (const [packageId, minutes] of Object.entries(DURATIONS)) {
      const priced: string[] = [];
      for (const time of EVERY_FIVE_MINUTES) {
        if ((await price(packageId, time)).ok) priced.push(time);
      }
      expect(priced, packageId).toEqual(await calendar(minutes, BOOKED_0900));
    }
  }, 60_000);

  it('still refuses a start the calendar does not offer', async () => {
    expect(await calendar(90, BOOKED_0900)).not.toContain('10:20');
    await expect(price('pkg-ultimate-90', '10:20')).resolves.toEqual({ ok: false, code: 'off-grid-departure' });
  });

  it('refuses an old fixed-timetable start that the calendar no longer offers', async () => {
    expect(await calendar(90, BOOKED_0900)).not.toContain('10:45');
    await expect(price('pkg-ultimate-90', '10:45')).resolves.toEqual({ ok: false, code: 'off-grid-departure' });
  });

  it('refuses a start that has already left today', async () => {
    vi.setSystemTime(new Date(`${DATE}T14:00:00+02:00`));
    await expect(price('pkg-ultimate-90', '12:30')).resolves.toEqual({ ok: false, code: 'off-grid-departure' });
  });

  it('judges a confirmed booking, which occupies its own start, by the empty-day grid only', async () => {
    wixHolds([...BOOKED_0900, ['12:30', '14:15']]);
    await expect(price('pkg-ultimate-90', '12:30', 'CONFIRMED')).resolves.toMatchObject({ ok: true });
    expect(wix.listWixAvailability).not.toHaveBeenCalled();
  });

  it('does not let a confirmed status price any other time', async () => {
    for (const time of ['03:00', '10:20']) {
      await expect(price('pkg-ultimate-90', time, 'CONFIRMED'), time).resolves.toEqual({
        ok: false,
        code: 'off-grid-departure',
      });
    }
  });

  it('refuses an unconfirmed booking on a start another booking now holds', async () => {
    wixHolds([...BOOKED_0900, ['10:15', '12:00']]);
    await expect(price('pkg-ultimate-90', '10:15')).resolves.toEqual({ ok: false, code: 'off-grid-departure' });
  });

  it('fails, rather than refusing the start, when Wix availability cannot be read', async () => {
    wix.listWixAvailability.mockRejectedValue(new Error('Wix is down'));
    await expect(price('pkg-ultimate-90', '10:15')).rejects.toThrow('Wix is down');
  });

  it('still prices an empty-day grid start when Wix availability cannot be read, and says so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    wix.listWixAvailability.mockRejectedValue(new Error('Wix is down'));
    await expect(price('pkg-ultimate-90', '12:30')).resolves.toMatchObject({ ok: true, calculatedPrice: 850 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('pricing an empty-day grid start'), 'Wix is down');
    warn.mockRestore();
  });
});
