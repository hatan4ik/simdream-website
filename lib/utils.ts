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

export function formatCurrency(amount: number, currency: 'ILS' | 'USD' = 'ILS'): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasFraction = !Number.isInteger(rounded);
  const fractionOptions = hasFraction
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { maximumFractionDigits: 0 };

  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      ...fractionOptions,
    }).format(rounded);
  }

  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    ...fractionOptions,
  }).format(rounded).replace('ILS', '₪');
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

/** Fills `{name}` placeholders; unknown placeholders remain visible so gaps show up in tests. */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
  );
}

/** Whole shekels formatted as printed across offers and SEO copy (e.g. `₪1,290`). */
export function formatWholeIls(amount: number): string {
  return `₪${amount.toLocaleString('en-US')}`;
}

export function formatDate(dateString: string): string {
  try {
    // Parse YYYY-MM-DD in local time rather than UTC midnight to prevent timezone day-shift bugs
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [y, m, d] = dateString.split('-').map(Number);
      const localDate = new Date(y, (m || 1) - 1, d || 1);
      return new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(localDate);
    }

    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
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
