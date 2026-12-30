import { extendTailwindMerge, type ClassNameValue } from 'tailwind-merge';

// Tailwind CSS v4 font-size utilities without a `/line-height` modifier do not
// override an earlier `leading-*` utility (for example Button's `leading-[1.17648]`
// paired with `text-[17px]` or `text-sm`). Opt into the v4 merge behavior explicitly
// so tailwind-merge 3.7.2+ preserves preceding `leading-*` classes while still
// letting `text-lg/7`-style modifiers override them.
const twMerge = extendTailwindMerge({
  override: {
    conflictingClassGroups: {
      'font-size': [],
    },
  },
});

export function cn(...inputs: ClassNameValue[]) {
  return twMerge(...inputs);
}

const MAX_INTL_CACHE_ENTRIES = 32;
const numberFormatterCache = new Map<string, Intl.NumberFormat>();
const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getCachedFormatter<T>(cache: Map<string, T>, key: string, create: () => T): T {
  let cached = cache.get(key);
  if (!cached) {
    if (cache.size >= MAX_INTL_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cached = create();
    cache.set(key, cached);
  }
  return cached;
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasFraction = !Number.isInteger(rounded);
  const fractionOptions = hasFraction
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { maximumFractionDigits: 0 };

  const formatter = getCachedFormatter(
    numberFormatterCache,
    `ILS:${hasFraction ? 'frac' : 'int'}`,
    () => new Intl.NumberFormat('en-IL', { style: 'currency', currency: 'ILS', ...fractionOptions })
  );
  return formatter.format(rounded).replace('ILS', '₪');
}

/**
 * Adds calendar days to a YYYY-MM-DD date. Pure calendar arithmetic: parsing the string
 * as an instant and adding 24h steps breaks west of UTC and across DST changes.
 */
export function addDaysToYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** True only for real `YYYY-MM-DD` calendar dates (rejects 2027-02-30, 2026-13-01, 12/31/2026). */
export function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lightweight client-safe email format check (trimmed, ≤254 chars, `local@domain.tld`). */
export function isBasicEmailAddress(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 254 && BASIC_EMAIL_RE.test(trimmed);
}

/** Fills `{name}` placeholders; unknown placeholders remain visible so gaps show up in tests. */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match
  );
}

/** Whole shekels formatted as printed across offers and SEO copy (e.g. `₪1,290`). */
export function formatWholeIls(amount: number): string {
  const formatter = getCachedFormatter(numberFormatterCache, 'en-US:whole', () => new Intl.NumberFormat('en-US'));
  return `₪${formatter.format(amount)}`;
}

/** Shekels formatted with leading `₪` and Western Latin digits (`₪690`, `₪655.50`, `₪1,900`). */
export function formatIls(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasFraction = !Number.isInteger(rounded);
  const formatter = getCachedFormatter(
    numberFormatterCache,
    hasFraction ? 'en-US:ils-frac' : 'en-US:ils-whole',
    () =>
      new Intl.NumberFormat(
        'en-US',
        hasFraction ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }
      )
  );
  return `₪${formatter.format(rounded)}`;
}

const DEFAULT_DATE_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
};

export function formatDate(dateString: string): string {
  try {
    const formatter = getCachedFormatter(
      dateFormatterCache,
      'en-GB:default',
      () => new Intl.DateTimeFormat('en-GB', DEFAULT_DATE_FORMAT_OPTIONS)
    );
    // Parse YYYY-MM-DD in local time rather than UTC midnight to prevent timezone day-shift bugs
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [y, m, d] = dateString.split('-').map(Number);
      const localDate = new Date(y, (m || 1) - 1, d || 1);
      return formatter.format(localDate);
    }

    const date = new Date(dateString);
    return formatter.format(date);
  } catch {
    return dateString;
  }
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  return fallback;
}

export interface VerifiedMemberIdentity {
  id: string;
  contactId?: string;
  email: string;
  emailVerified: boolean;
  fullName?: string;
  provider?: 'wix';
}

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}
