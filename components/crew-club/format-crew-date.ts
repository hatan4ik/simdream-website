import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { ISRAEL_TIME_ZONE } from '@/lib/scheduler/israel-clock';

const BARE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const crewDateFormatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(language: Language, timeZone: 'UTC' | typeof ISRAEL_TIME_ZONE): Intl.DateTimeFormat {
  const cacheKey = `${language}:${timeZone}`;
  let formatter = crewDateFormatters.get(cacheKey);
  if (!formatter) {
    const baseLocale = CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en;
    const locale = language === 'ar' ? `${baseLocale}-u-nu-latn` : baseLocale;
    formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone,
    });
    crewDateFormatters.set(cacheKey, formatter);
  }
  return formatter;
}

/**
 * Formats an ISO date or timestamp for Crew Club cards using a cached per-locale
 * `Intl.DateTimeFormat` (`ar` always uses Western Latin digits). Bare `YYYY-MM-DD`
 * dates format in UTC so UTC midnight never shifts backward in negative-offset timezones;
 * full ISO timestamps format in `Asia/Jerusalem` to match the Tel Aviv facility calendar.
 */
export function formatCrewDate(iso: string | undefined | null, language: Language): string {
  if (!iso) return '';
  const trimmed = iso.trim();
  if (!trimmed) return '';
  const isBareDate = BARE_DATE_RE.test(trimmed);
  const parsed = new Date(isBareDate ? `${trimmed}T00:00:00Z` : trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);
  return getFormatter(language, isBareDate ? 'UTC' : ISRAEL_TIME_ZONE).format(parsed);
}
