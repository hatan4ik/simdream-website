import type { APIRequestContext } from '@playwright/test';
import type { FlightSlot } from '@/types';
import { expect } from '../../support/e2e';
import { israelDate, weekdayOf } from '../../support/booking-harness';

export type DurationAvailability = Record<string, { availableCount: number; minPriceIls: number }>;

export interface DaySchedule {
  slots: FlightSlot[];
  durationAvailability: DurationAvailability;
}

export interface OpenSlot {
  date: string;
  slot: FlightSlot;
}

const LAST_RIBBON_OFFSET = 12;

export class ScheduleApi {
  constructor(private readonly request: APIRequestContext) {}

  async day(date: string, duration: number): Promise<DaySchedule> {
    const response = await this.request.get(
      `/api/slots?date=${date}&duration=${duration}&includeEfficiency=true`
    );
    expect(response.status(), `GET /api/slots for ${date} (${duration}m)`).toBe(200);
    return (await response.json()) as DaySchedule;
  }

  async findOpenSlot(options: {
    duration: number;
    minWindowMinutes?: number;
    weekdays?: readonly number[];
    fromOffset?: number;
  }): Promise<OpenSlot> {
    const { duration, minWindowMinutes = duration, weekdays, fromOffset = 2 } = options;
    for (let offset = fromOffset; offset <= LAST_RIBBON_OFFSET; offset++) {
      const date = israelDate(offset);
      if (weekdays && !weekdays.includes(weekdayOf(date))) continue;
      const { slots } = await this.day(date, duration);
      const slot = slots.find(
        (candidate) => candidate.available && (candidate.maxAvailableMinutes ?? duration) >= minWindowMinutes
      );
      if (slot) return { date, slot };
    }
    throw new Error(`No open ${duration}m slot with a ${minWindowMinutes}m window inside the date ribbon.`);
  }
}
