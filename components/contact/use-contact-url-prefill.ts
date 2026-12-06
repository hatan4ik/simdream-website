'use client';

import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { DispatchInquiryFormData } from '@/components/contact/use-dispatch-inquiry';

/**
 * Reads `/contact?subject=subscription|route` query parameters and prefills the inquiry form.
 * Catalogs (`subscription-passes`, `experience-routes`) stay dynamically imported so they never
 * enter the static bundle graph for `/contact`.
 */
export function useContactUrlPrefill(
  setFormData: Dispatch<SetStateAction<DispatchInquiryFormData>>
) {
  const { t, language } = useLanguage();
  /** The last message this page prefilled itself, so a language change can replace it safely. */
  const autoPrefillRef = useRef('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const subject = params.get('subject');
    if (subject !== 'subscription' && subject !== 'route') return;

    let cancelled = false;
    void (async () => {
      let prefill: { subject: string; message: string } | undefined;
      if (subject === 'subscription') {
        const { findSubscriptionPass } = await import('@/lib/data/subscription-passes');
        const subscription = findSubscriptionPass(params.get('plan'));
        const subscriptionTitle = (subscription?.copy[language] ?? subscription?.copy.en)?.title;
        prefill = {
          subject: 'Flight Subscription Enrolment',
          message: subscriptionTitle
            ? t.contact.subscriptionPlanInquiryPrefill.replace('{{plan}}', subscriptionTitle)
            : t.contact.subscriptionInquiryPrefill,
        };
      } else if (subject === 'route') {
        // /experiences#world-routes links here with the id of an on-request World Trio or adventure.
        const { ADVENTURES, WORLD_ROUTES } = await import('@/lib/data/experience-routes');
        const requested = params.get('route') ?? '';
        const route = WORLD_ROUTES.find((entry) => entry.id === requested);
        const adventure = ADVENTURES.find((entry) => entry.id === requested);
        const title =
          (route?.copy[language] ?? route?.copy.en)?.title ??
          (adventure?.copy[language] ?? adventure?.copy.en)?.title;
        if (title) {
          prefill = {
            subject: 'World Route or Adventure Request',
            message: t.contact.routeInquiryPrefill.replace('{{route}}', title),
          };
        }
      }
      if (cancelled || !prefill) return;
      const next = prefill;
      // The saved language is adopted after hydration, so this runs again; replace our own earlier
      // prefill (never text the visitor typed) with the one in the final language.
      setFormData((current) => {
        const untouched = current.message === '' || current.message === autoPrefillRef.current;
        return { ...current, subject: next.subject, message: untouched ? next.message : current.message };
      });
      autoPrefillRef.current = next.message;
    })();
    return () => {
      cancelled = true;
    };
  }, [
    language,
    setFormData,
    t.contact.subscriptionInquiryPrefill,
    t.contact.subscriptionPlanInquiryPrefill,
    t.contact.routeInquiryPrefill,
  ]);
}
