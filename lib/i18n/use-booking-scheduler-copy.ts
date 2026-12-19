'use client';

import { useMemo } from 'react';
import { BOOKING_SCHEDULER_COPY_HE } from './booking-scheduler-he';
import {
  hydrateBookingSchedulerCopy,
  type BookingSchedulerNamespaceCopy,
  type HydratedBookingSchedulerCopy,
} from './booking-scheduler-meta';
import { useLanguage } from './language-context';
import type { Language } from './languages';
import { useNamespaceCopyForLanguage } from './use-namespace-copy';

/**
 * Resolves the `booking-scheduler` namespace for an explicit `language` prop without requiring
 * `LanguageProvider`, using the Hebrew inline default (or SSR slice when provided) for instant paint.
 */
export function useBookingSchedulerCopyForLanguage(
  language: Language,
  initialLanguage?: Language,
  initialCopy?: BookingSchedulerNamespaceCopy
): HydratedBookingSchedulerCopy {
  const raw = useNamespaceCopyForLanguage(
    'booking-scheduler',
    language,
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? BOOKING_SCHEDULER_COPY_HE
  );
  return useMemo(() => hydrateBookingSchedulerCopy(raw, language), [raw, language]);
}

/**
 * Resolves the `booking-scheduler` namespace for the active `LanguageProvider` language,
 * using the Hebrew inline default (or SSR slice when provided) and fetching non-Hebrew JSON on demand.
 */
export function useBookingSchedulerCopy(
  initialLanguage?: Language,
  initialCopy?: BookingSchedulerNamespaceCopy
): HydratedBookingSchedulerCopy {
  const { language } = useLanguage();
  return useBookingSchedulerCopyForLanguage(language, initialLanguage, initialCopy);
}
