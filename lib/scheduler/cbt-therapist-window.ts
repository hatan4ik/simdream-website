import { israelLocalToInstant, weekdayOf } from './israel-clock';

/** Minimum advance notice required to schedule a Licensed CBT Therapist Co-Lead. */
const CBT_THERAPIST_MIN_LEAD_HOURS = 72;

/** Therapist co-lead operating window in Israel local time (Sun–Thu, 10:00–20:00). */
const CBT_THERAPIST_FIRST_START_MINUTES = 10 * 60;
const CBT_THERAPIST_LAST_START_MINUTES = 20 * 60;

/**
 * Verifies whether a requested Fear of Flying slot can safely accept the optional
 * Licensed CBT Therapist Co-Lead (`addon-cbt-therapist`, +₪350) without a live
 * Wix therapist resource calendar: Sun–Thu 10:00–20:00 Israel time, >= 72 hours ahead.
 */
export function isWithinCbtTherapistWindow(
  bookingDate: string,
  startTime: string,
  now: Date = new Date()
): boolean {
  const day = weekdayOf(bookingDate);
  if (day === null || day < 0 || day > 4) return false;

  const match = /^(\d{2}):(\d{2})$/.exec(startTime.trim());
  if (!match) return false;
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  if (startMinutes < CBT_THERAPIST_FIRST_START_MINUTES || startMinutes > CBT_THERAPIST_LAST_START_MINUTES) {
    return false;
  }

  const startMs = israelLocalToInstant(bookingDate, startTime.trim()).getTime();
  if (!Number.isFinite(startMs)) return false;
  return startMs - now.getTime() >= CBT_THERAPIST_MIN_LEAD_HOURS * 3_600_000;
}
