import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { REFUND_POLICY } from './refund-policy';

/**
 * Dates for the refund form in the page language. Western digits everywhere (Arabic uses the
 * Latin-digit Gregorian variant, as the rest of the site does) and the Gregorian calendar.
 */
const localeFor = (language: Language) =>
  language === 'ar'
    ? `${CALENDAR_LOCALES.ar}-u-ca-gregory-nu-latn`
    : CALENDAR_LOCALES[language] || CALENDAR_LOCALES.en;

const sessionDateFormatters = new Map<Language, Intl.DateTimeFormat>();
const israelInstantFormatters = new Map<Language, Intl.DateTimeFormat>();

/** A calendar date (`YYYY-MM-DD`) as, for example, "Sat, 14 Nov 2026". Time zones cannot shift it. */
export function formatSessionDate(language: Language, ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number);
  let formatter = sessionDateFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeFor(language), {
      timeZone: 'UTC',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    sessionDateFormatters.set(language, formatter);
  }
  return formatter.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/** An instant on the Israel clock as, for example, "Sat, 14 Nov, 10:00". */
export function formatInstantInIsrael(language: Language, iso: string): string {
  let formatter = israelInstantFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeFor(language), {
      timeZone: REFUND_POLICY.timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    israelInstantFormatters.set(language, formatter);
  }
  return formatter.format(new Date(iso));
}
