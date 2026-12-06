import type {
  Booking,
  DailyEfficiencyReport,
  DailyScheduleBlock,
  GapCollisionAlert,
  PublicCapacityReport,
} from '@/types';
import {
  canTileIntervalZeroWaste,
  getDayOperatingConfig,
  getReservedMinutesForFlight,
  is45MinutePromoDay,
  minutesToTime,
  timeToMinutes,
} from './kantorovich-engine';

interface ScheduledBookingInterval {
  booking: Booking;
  startMin: number;
  flightEndMin: number;
  endMin: number;
  flightDur: number;
  reservedDur: number;
}

function buildDayBookingIntervals(dateString: string, allBookings: readonly Booking[]): ScheduledBookingInterval[] {
  return allBookings
    .filter((b) => b.bookingDate === dateString && b.status !== 'cancelled')
    .map((b) => {
      const startMin = timeToMinutes(b.startTime);
      const dur = b.durationMinutes || Math.max(30, timeToMinutes(b.endTime) - startMin);
      const resDur = getReservedMinutesForFlight(dur);
      return {
        booking: b,
        startMin,
        flightEndMin: startMin + dur,
        endMin: startMin + resDur,
        flightDur: dur,
        reservedDur: resDur,
      };
    })
    .sort((a, b) => a.startMin - b.startMin);
}

/**
 * Computes the Daily Efficiency Report & Gap Collision Alerts for the Admin Dashboard
 * per Part 2 Section 3 of `devux_devui.md`.
 */
export function evaluateDailyEfficiency(
  dateString: string,
  allBookings: Booking[]
): DailyEfficiencyReport {
  const config = getDayOperatingConfig(dateString);
  const isPromoDay = is45MinutePromoDay(dateString);
  const dayBookings = buildDayBookingIntervals(dateString, allBookings);

  let bookedMinutes = 0;
  let pureFlightMinutes = 0;
  let turnaroundMinutes = 0;
  let freeValidMinutes = 0;
  let orphanGapMinutes = 0;
  let actualRevenueIls = 0;

  const timelineBlocks: DailyScheduleBlock[] = [];
  const gapAlerts: GapCollisionAlert[] = [];

  let cursor = config.openMinutes;

  for (let i = 0; i < dayBookings.length; i++) {
    const item = dayBookings[i];
    if (item.booking.paymentStatus === 'paid') actualRevenueIls += item.booking.totalIls || 0;

    // Check gap before this booking
    if (item.startMin > cursor) {
      const gap = item.startMin - cursor;
      const isPrime = config.isSaturday || cursor > 18 * 60;
      const canTile = canTileIntervalZeroWaste(gap, isPrime, isPromoDay, cursor);

      if (!canTile) {
        orphanGapMinutes += gap;
        const lostRev = Math.min(450, Math.round(gap * 10));
        const recommendedStart = minutesToTime(cursor);
        const altShift = minutesToTime(cursor + 75 <= config.closeMinutes ? cursor + 75 : cursor);
        const msg = `Attention! Kantorovich Zero-Waste Rule violated: ${gap} min dead window (${minutesToTime(cursor)}–${minutesToTime(item.startMin)}, lost revenue up to ₪${lostRev}). Recommended to shift ${item.booking.bookingReference} start to ${recommendedStart}${altShift !== recommendedStart ? ` or ${altShift}` : ''}.`;

        gapAlerts.push({
          id: `gap-${dateString}-${cursor}`,
          gapStart: minutesToTime(cursor),
          gapEnd: minutesToTime(item.startMin),
          gapMinutes: gap,
          lostRevenueIls: lostRev,
          violatingBookingId: item.booking.id,
          violatingBookingRef: item.booking.bookingReference,
          recommendedShiftTime: recommendedStart,
          message: msg,
        });

        timelineBlocks.push({
          start: minutesToTime(cursor),
          end: minutesToTime(item.startMin),
          type: 'orphan_gap',
          minutes: gap,
          label: `DEAD WINDOW (${gap}m Orphan Gap)`,
          recommendedShiftTime: recommendedStart,
        });
      } else {
        freeValidMinutes += gap;
        timelineBlocks.push({
          start: minutesToTime(cursor),
          end: minutesToTime(item.startMin),
          type: 'free_valid',
          minutes: gap,
          label: `Available (${gap}m Valid Block)`,
        });
      }
    }

    // Add flight block
    pureFlightMinutes += item.flightDur;
    const turnMin = item.reservedDur - item.flightDur;
    turnaroundMinutes += turnMin;
    bookedMinutes += item.reservedDur;

    timelineBlocks.push({
      start: minutesToTime(item.startMin),
      end: minutesToTime(item.flightEndMin),
      type: 'booked',
      minutes: item.flightDur,
      booking: item.booking,
      label: `${item.booking.pilotName} (${item.flightDur}m Flight)`,
    });

    timelineBlocks.push({
      start: minutesToTime(item.flightEndMin),
      end: minutesToTime(item.endMin),
      type: 'turnaround',
      minutes: turnMin,
      booking: item.booking,
      label: `+${turnMin}m Tech Turnaround`,
    });

    cursor = Math.max(cursor, item.endMin);
  }

  // Trailing interval until closeMinutes
  if (cursor < config.closeMinutes) {
    const gap = config.closeMinutes - cursor;
    const isPrime = config.isSaturday || cursor > 18 * 60;
    const canTile = canTileIntervalZeroWaste(gap, isPrime, isPromoDay, cursor);

    if (!canTile) {
      orphanGapMinutes += gap;
      const lostRev = Math.min(450, Math.round(gap * 10));
      const lastBooking = dayBookings[dayBookings.length - 1];
      const recommendedShift = lastBooking
        ? minutesToTime(Math.max(config.openMinutes, config.closeMinutes - lastBooking.reservedDur))
        : minutesToTime(cursor);

      gapAlerts.push({
        id: `gap-${dateString}-${cursor}`,
        gapStart: minutesToTime(cursor),
        gapEnd: minutesToTime(config.closeMinutes),
        gapMinutes: gap,
        lostRevenueIls: lostRev,
        violatingBookingId: lastBooking?.booking.id,
        violatingBookingRef: lastBooking?.booking.bookingReference,
        recommendedShiftTime: recommendedShift,
        message: `Attention! Kantorovich Zero-Waste Rule violated: ${gap} min trailing tail (${minutesToTime(cursor)}–${minutesToTime(config.closeMinutes)}, lost revenue up to ₪${lostRev}). Align preceding booking to ${recommendedShift}.`,
      });

      timelineBlocks.push({
        start: minutesToTime(cursor),
        end: minutesToTime(config.closeMinutes),
        type: 'orphan_gap',
        minutes: gap,
        label: `DEAD TAIL (${gap}m Orphan Window)`,
        recommendedShiftTime: recommendedShift,
      });
    } else {
      freeValidMinutes += gap;
      timelineBlocks.push({
        start: minutesToTime(cursor),
        end: minutesToTime(config.closeMinutes),
        type: 'free_valid',
        minutes: gap,
        label: `Available (${gap}m Valid Block)`,
      });
    }
  }

  // Projected max revenue if all remaining valid minutes are sold at ~9.38 ILS/min (7320 ILS / 780 min benchmark)
  const potentialAdditionalRevenue = Math.round(freeValidMinutes * 9.38);
  const projectedMaxRevenueIls = actualRevenueIls + potentialAdditionalRevenue;
  const potentialLostRevenueIls = gapAlerts.reduce((acc, a) => acc + a.lostRevenueIls, 0);

  const usableFund = config.totalFundMinutes - orphanGapMinutes;
  const efficiencyPercent = Math.round((usableFund / config.totalFundMinutes) * 100);

  return {
    date: dateString,
    dayOfWeek: config.dayOfWeek,
    operatingWindow: config.operatingWindow,
    totalFundMinutes: config.totalFundMinutes,
    bookedMinutes,
    pureFlightMinutes,
    turnaroundMinutes,
    freeValidMinutes,
    orphanGapMinutes,
    efficiencyPercent,
    actualRevenueIls,
    projectedMaxRevenueIls,
    potentialLostRevenueIls,
    isZeroWasteCompliant: orphanGapMinutes === 0,
    gapAlerts,
    timelineBlocks,
  };
}

/**
 * Projects the admin efficiency report onto what the public booking page may see:
 * capacity figures and block geometry only. Booking objects, pilot names in labels,
 * gap alerts (which cite booking references) and revenue figures are dropped.
 */
export function toPublicCapacityReport(report: DailyEfficiencyReport): PublicCapacityReport {
  return {
    date: report.date,
    dayOfWeek: report.dayOfWeek,
    operatingWindow: report.operatingWindow,
    totalFundMinutes: report.totalFundMinutes,
    bookedMinutes: report.bookedMinutes,
    pureFlightMinutes: report.pureFlightMinutes,
    turnaroundMinutes: report.turnaroundMinutes,
    freeValidMinutes: report.freeValidMinutes,
    orphanGapMinutes: report.orphanGapMinutes,
    efficiencyPercent: report.efficiencyPercent,
    isZeroWasteCompliant: report.isZeroWasteCompliant,
    timelineBlocks: report.timelineBlocks.map(({ start, end, type, minutes }) => ({ start, end, type, minutes })),
  };
}
