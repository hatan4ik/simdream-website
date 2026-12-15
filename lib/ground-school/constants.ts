/**
 * Authoritative Ground School programme facts (Single Source of Truth).
 *
 * Kept separate from 7-locale copy dictionaries so API routes, Wix checkout adapters,
 * and SEO metadata can read prices, duration, and instructor credentials without
 * pulling multi-locale text into the Cloudflare Worker bundle.
 */

export const GROUND_SCHOOL_TUITION_ILS = 5_400;
export const GROUND_SCHOOL_DURATION_WEEKS = 8;
export const GROUND_SCHOOL_ACADEMIC_HOURS = 60;

export const GROUND_SCHOOL_INSTRUCTOR = {
  name: 'Edan A. Eisenberg',
  credentials: 'CFI / CFII / MEI',
} as const;
