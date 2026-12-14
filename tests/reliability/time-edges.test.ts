import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FlightSlot } from '@/types';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';

const SERVER_TIME_ZONES = ['UTC', 'America/Los_Angeles', 'Asia/Jerusalem', 'Pacific/Kiritimati'] as const;

const OPENING_HOURS_CASES = [
  { date: '2026-03-27', day: 'Friday, spring-forward day', firstDeparture: '09:00' },
  { date: '2026-10-25', day: 'Sunday, fall-back day', firstDeparture: '09:00' },
  { date: '2026-12-31', day: 'Thursday, year end', firstDeparture: '09:00' },
  { date: '2027-01-01', day: 'Friday, new year', firstDeparture: '09:00' },
  { date: '2027-01-02', day: 'Saturday', firstDeparture: '09:00' },
  { date: '2028-02-29', day: 'Tuesday, leap day', firstDeparture: '09:00', now: '2027-12-01T08:00:00+02:00' },
  { date: '2028-03-01', day: 'Wednesday after leap day', firstDeparture: '09:00', now: '2027-12-01T08:00:00+02:00' },
];

const DST_WEEKS = [
  { transition: '2026-03-27', weekEarlier: '2026-03-20', change: 'spring-forward' },
  { transition: '2026-10-25', weekEarlier: '2026-10-18', change: 'fall-back' },
];

async function getSlots(app: TestApp, date: string, duration: number) {
  const { GET } = await app.routes.slots();
  return readJson<FlightSlot[]>(await GET(apiRequest(`/api/slots?date=${date}&duration=${duration}`)));
}

describe.each(SERVER_TIME_ZONES)('with the server clock in %s', (timeZone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', timeZone);
  });

  it.each(OPENING_HOURS_CASES)('opens $date ($day) at $firstDeparture', async ({ date, firstDeparture, now }) => {
    const app = await loadApp({ now, reuseModules: true });

    const response = await getSlots(app, date, 60);

    expect(response.status).toBe(200);
    expect(response.body[0]?.startTime).toBe(firstDeparture);
    expect(response.body.every((slot) => slot.date === date)).toBe(true);
  });

  it.each(DST_WEEKS)('offers the same wall-clock departures on the $change day as one week earlier', async ({ transition, weekEarlier }) => {
    const app = await loadApp({ reuseModules: true });
    const grid = (slots: FlightSlot[]) =>
      slots.map(({ startTime, endTime, reservedEndTime, available }) => ({ startTime, endTime, reservedEndTime, available }));

    for (const duration of [30, 45, 60, 90, 120]) {
      const [onTransition, onWeekEarlier] = await Promise.all([
        getSlots(app, transition, duration),
        getSlots(app, weekEarlier, duration),
      ]);
      expect(onTransition.body.length, `${duration}m departures`).toBeGreaterThan(0);
      expect(grid(onTransition.body), `${duration}m departures`).toEqual(grid(onWeekEarlier.body));
    }
  });
});

describe('departures earlier today', () => {
  const EVENING = '2026-11-01T20:00:00+02:00';

  it('stops offering departures once their start time has passed (REL-8)', async () => {
    const morning = await loadApp({ now: '2026-11-01T08:00:00+02:00', reuseModules: true });
    const offeredInTheMorning = (await getSlots(morning, '2026-11-01', 30)).body.filter(
      (slot) => slot.available && slot.startTime < '20:00'
    );
    expect(offeredInTheMorning.length).toBeGreaterThan(0);

    const evening = await loadApp({ now: EVENING, reuseModules: true });
    const offeredInTheEvening = (await getSlots(evening, '2026-11-01', 30)).body.filter(
      (slot) => slot.available && slot.startTime < '20:00'
    );

    expect(offeredInTheEvening).toEqual([]);
  });
});

describe('impossible calendar dates', () => {
  const IMPOSSIBLE_DATES = ['2027-02-29', '2027-02-30', '2027-04-31', '2027-13-01', '2027-00-10', '2027-11-00'];

  it.each(IMPOSSIBLE_DATES)('rejects a departure query for %s (REL-9)', async (date) => {
    const app = await loadApp({ reuseModules: true });

    const response = await getSlots(app, date, 60);

    expect(response.status).toBe(400);
  });
});
