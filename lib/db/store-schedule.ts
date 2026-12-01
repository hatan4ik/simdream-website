import 'server-only';

import type { Booking, DailyEfficiencyReport, FlightSlot } from '@/types';
import {
  closeDepartedSlots,
  evaluateDailyEfficiency,
  generateKantorovichSlots,
  getDayOperatingConfig,
  getReservedMinutesForFlight,
  timeToMinutes,
} from '@/lib/scheduler/kantorovich-engine';
import { BookingConflictError, RecordNotFoundError } from './store-mappers';

export function computeAvailableSlots(dateString: string, durationMinutes: number, bookings: Booking[]): FlightSlot[] {
  return closeDepartedSlots(generateKantorovichSlots(dateString, durationMinutes, bookings), new Date());
}

export function computeDurationAvailability(
  dateString: string,
  bookings: Booking[]
): Record<number, { availableCount: number; minPriceIls: number }> {
  const now = new Date();
  const durations = [30, 45, 60, 90, 120];
  return Object.fromEntries(
    durations.map((duration) => {
      const available = closeDepartedSlots(generateKantorovichSlots(dateString, duration, bookings), now).filter(
        (slot) => slot.available
      );
      return [
        duration,
        {
          availableCount: available.length,
          minPriceIls: available.length
            ? Math.min(...available.map((slot) => slot.dynamicPriceIls || slot.basePriceIls))
            : 0,
        },
      ];
    })
  );
}

export function computeDailyEfficiencyReport(dateString: string, bookings: Booking[]): DailyEfficiencyReport {
  return evaluateDailyEfficiency(dateString, bookings);
}

export async function assertBookableStartOp(
  getAvailableSlots: (date: string, duration: number) => Promise<FlightSlot[]>,
  date: string,
  startTime: string,
  duration: number
): Promise<FlightSlot> {
  const config = getDayOperatingConfig(date);
  const startMinutes = timeToMinutes(startTime);
  if (!Number.isFinite(startMinutes) || startMinutes < config.openMinutes) {
    throw new BookingConflictError('The selected departure time is outside operating hours.');
  }
  const slots = await getAvailableSlots(date, duration);
  const slot = slots.find((item) => item.startTime === startTime && item.available);
  if (!slot) throw new BookingConflictError('The selected departure slot is no longer available.');
  return slot;
}

export async function assertRescheduleAllowedOp(
  getBookingById: (id: string) => Promise<Booking | undefined>,
  getBookings: (date: string) => Promise<Booking[]>,
  id: string,
  startTime: string
): Promise<void> {
  const booking = await getBookingById(id);
  if (!booking) throw new RecordNotFoundError('Booking not found.');
  const config = getDayOperatingConfig(booking.bookingDate);
  const start = timeToMinutes(startTime);
  const reservedEnd = start + getReservedMinutesForFlight(booking.durationMinutes);
  if (!Number.isFinite(start) || start < config.openMinutes || reservedEnd > config.closeMinutes) {
    throw new BookingConflictError('The proposed time is outside operating hours.');
  }
  const conflicts = (await getBookings(booking.bookingDate)).some((item) => {
    if (item.id === id || item.bookingDate !== booking.bookingDate || item.status === 'cancelled') return false;
    const itemStart = timeToMinutes(item.startTime);
    const itemEnd = itemStart + getReservedMinutesForFlight(item.durationMinutes);
    return start < itemEnd && reservedEnd > itemStart;
  });
  if (conflicts) throw new BookingConflictError('The proposed time conflicts with another booking.');
}
