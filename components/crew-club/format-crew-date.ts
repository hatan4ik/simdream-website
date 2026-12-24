import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { ISRAEL_TIME_ZONE } from '@/lib/scheduler/israel-clock';

const BARE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  return getLocalizedDateFormatter(language, {
    month: 'short',
    timeZone: isBareDate ? 'UTC' : ISRAEL_TIME_ZONE,
  }).format(parsed);
}

/** Formats numeric Crew Club amounts/points with the same locale rule used in the member dashboard. */
export function formatCrewNumber(value: number, language: Language): string {
  return value.toLocaleString(language === 'ru' ? 'ru-RU' : 'en-US');
}
