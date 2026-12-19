import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { FREE_RESCHEDULE_NOTICE_HOURS } from '@/lib/legal/policy-constants';

export interface FlightCalendarInviteInput {
  /** Israel local date `YYYY-MM-DD`. */
  date: string;
  /** Israel local start time `HH:MM`. */
  startTime: string;
  /** Flight session duration in minutes (e.g. 30, 45, 60, 90, 120). */
  durationMinutes: number;
  /** Optional localized package title. */
  title?: string;
  /** Optional booking reference (e.g. `SD-737-1042`). */
  bookingReference?: string;
}

interface PendingFlightCalendarPayload {
  date: string;
  startTime: string;
  durationMinutes: number;
  title?: string;
}

const PENDING_FLIGHT_CALENDAR_STORAGE_KEY = 'simdream:pending-flight-calendar';
const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const ISRAEL_OFFSET_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jerusalem',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const CALENDAR_ACTION_COPY: Record<
  Language,
  { addToCalendar: string; rescheduleOrCancel: string }
> = {
  he: { addToCalendar: 'הוספה ליומן (.ics)', rescheduleOrCancel: 'שינוי מועד / ביטול' },
  en: { addToCalendar: 'Add to Calendar (.ics)', rescheduleOrCancel: 'Reschedule / Cancel' },
  ru: { addToCalendar: 'В календарь (.ics)', rescheduleOrCancel: 'Перенос / отмена' },
  fr: { addToCalendar: 'Ajouter au calendrier (.ics)', rescheduleOrCancel: 'Reporter / Annuler' },
  ar: { addToCalendar: 'إضافة إلى التقويم (.ics)', rescheduleOrCancel: 'إعادة جدولة / إلغاء' },
  es: { addToCalendar: 'Añadir al calendario (.ics)', rescheduleOrCancel: 'Cambiar / Cancelar' },
  de: { addToCalendar: 'In Kalender (.ics)', rescheduleOrCancel: 'Umbuchen / Stornieren' },
};

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUtcIcsStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Converts an `Asia/Jerusalem` wall-clock date/time (`YYYY-MM-DD`, `HH:MM`) to a UTC `Date`,
 * accounting for Israel Standard Time (UTC+2) and Israel Daylight Time (UTC+3).
 */
export function israelWallTimeToUtcDate(dateYmd: string, timeHm: string): Date | null {
  const dateMatch = YMD_RE.exec(dateYmd.trim());
  const timeMatch = HM_RE.exec(timeHm.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  // Verify calendar validity (e.g. reject 2026-02-31).
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  // Resolve exact Asia/Jerusalem offset for that wall-clock instant using two iterations.
  let guessUtcMs = Date.UTC(year, month - 1, day, hour, minute);
  const targetWallMs = guessUtcMs;
  for (let i = 0; i < 2; i += 1) {
    const parts = ISRAEL_OFFSET_FORMATTER.formatToParts(new Date(guessUtcMs));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const actualWallMs = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute')
    );
    const diffMs = targetWallMs - actualWallMs;
    if (diffMs === 0) break;
    guessUtcMs += diffMs;
  }
  return new Date(guessUtcMs);
}

/** Builds an RFC 5545 `.ics` calendar file for a booked SimDream flight session. */
export function buildFlightBookingIcs(
  input: FlightCalendarInviteInput,
  now: Date = new Date()
): string | null {
  const duration = Number.isFinite(input.durationMinutes) && input.durationMinutes > 0
    ? Math.round(input.durationMinutes)
    : 60;
  const startUtc = israelWallTimeToUtcDate(input.date, input.startTime);
  if (!startUtc) return null;

  const endUtc = new Date(startUtc.getTime() + duration * 60_000);
  const summary = input.title?.trim()
    ? `SimDream 737 MAX — ${input.title.trim()}`
    : `SimDream Boeing 737 MAX (${duration} min)`;
  const location = `${FACILITY_INFO.address.streetEn}, Tel Aviv-Yafo ${FACILITY_INFO.address.postalCode}, Israel`;
  const descriptionParts = [
    input.bookingReference?.trim() ? `Ref: ${input.bookingReference.trim()}` : null,
    `Arrive ${FACILITY_INFO.requirements.arriveEarlyMinutes} min before departure (>${FACILITY_INFO.requirements.lateThresholdMinutes} min late may shorten flight without refund).`,
    `Free reschedule up to ${FREE_RESCHEDULE_NOTICE_HOURS}h before departure.`,
    `Phone: ${FACILITY_INFO.contact.phoneDisplay} | ${FACILITY_INFO.contact.email}`,
    `Waze: ${FACILITY_INFO.wazeNavigationUrl}`,
  ].filter((line): line is string => Boolean(line));

  const uidSlug = (input.bookingReference?.trim() || `${input.date}-${input.startTime.replace(':', '')}`)
    .replace(/[^A-Za-z0-9_-]/g, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SimDream Israel//Boeing 737 MAX Simulator//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidSlug}@simdream.co.il`,
    `DTSTAMP:${formatUtcIcsStamp(now)}`,
    `DTSTART:${formatUtcIcsStamp(startUtc)}`,
    `DTEND:${formatUtcIcsStamp(endUtc)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`SimDream 737 MAX — arrive ${FACILITY_INFO.requirements.arriveEarlyMinutes} min early`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

/** Triggers a browser download of the generated `.ics` calendar file. */
export function downloadFlightBookingIcs(input: FlightCalendarInviteInput): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const ics = buildFlightBookingIcs(input);
  if (!ics) return false;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeRef = (input.bookingReference?.trim() || input.date).replace(/[^A-Za-z0-9_-]/g, '');
  link.href = url;
  link.download = `simdream-flight-${safeRef}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Saves non-PII flight timing in sessionStorage before redirecting to hosted payment checkout. */
export function savePendingFlightCalendar(payload: PendingFlightCalendarPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_FLIGHT_CALENDAR_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-browsing storage restrictions.
  }
}

/** Reads the saved non-PII flight timing on `/book/success` if present and valid. */
export function readPendingFlightCalendar(): PendingFlightCalendarPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_FLIGHT_CALENDAR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingFlightCalendarPayload>;
    if (
      typeof parsed.date === 'string' &&
      typeof parsed.startTime === 'string' &&
      typeof parsed.durationMinutes === 'number' &&
      YMD_RE.test(parsed.date) &&
      HM_RE.test(parsed.startTime) &&
      parsed.durationMinutes > 0
    ) {
      return {
        date: parsed.date,
        startTime: parsed.startTime,
        durationMinutes: parsed.durationMinutes,
        title: typeof parsed.title === 'string' ? parsed.title : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}
