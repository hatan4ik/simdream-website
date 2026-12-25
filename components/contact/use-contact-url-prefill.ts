'use client';

import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import type { DispatchInquiryFormData } from '@/components/contact/use-dispatch-inquiry';
import type { SubscriptionPassId } from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import { fetchNamespaceCopy } from '@/lib/i18n/use-namespace-copy';

/**
 * Reads `/contact?subject=subscription|route|aerophobia-byot|aerophobia-track|fundraising` query parameters
 * and prefills the inquiry form using the per-locale JSON namespaces (`subscription-passes`,
 * `experiences`, `contact`, `world-tour-80`), keeping the 7-locale TypeScript catalogs out of `/contact` and the
 * Worker bundle.
 */
export function useContactUrlPrefill(
  setFormData: Dispatch<SetStateAction<DispatchInquiryFormData>>
) {
  const { t, language } = useLanguage();
  /** The last message this page prefilled itself, so a language change can replace it safely. */
  const autoPrefillRef = useRef('');
  const scrolledRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const subject = params.get('subject');
    if (
      subject !== 'subscription' &&
      subject !== 'route' &&
      subject !== 'aerophobia-byot' &&
      subject !== 'aerophobia-track' &&
      subject !== 'fundraising'
    ) {
      return;
    }

    let cancelled = false;
    void (async () => {
      let prefill: { subject: string; message: string } | undefined;
      if (subject === 'subscription') {
        const planId = params.get('plan');
        const passesCopy = planId ? await fetchNamespaceCopy('subscription-passes', language) : null;
        const subscriptionTitle = planId ? passesCopy?.passes[planId as SubscriptionPassId]?.title : undefined;
        prefill = {
          subject: planId?.startsWith('pro-') ? 'Pilot Assessment Screening' : 'Flight Track Enrollment',
          message: subscriptionTitle
            ? t.contact.subscriptionPlanInquiryPrefill.replace('{{plan}}', subscriptionTitle)
            : t.contact.subscriptionInquiryPrefill,
        };
      } else if (subject === 'route') {
        // /experiences#world-routes links here with the id of an on-request World Trio or adventure.
        const requested = params.get('route') ?? '';
        const experiencesCopy = requested ? await fetchNamespaceCopy('experiences', language) : null;
        const title =
          experiencesCopy?.routes[requested]?.title ??
          experiencesCopy?.adventures[requested]?.title;
        if (title) {
          prefill = {
            subject: 'World Route or Adventure Request',
            message: t.contact.routeInquiryPrefill.replace('{{route}}', title),
          };
        }
      } else if (subject === 'aerophobia-byot' || subject === 'aerophobia-track') {
        const contactCopy = await fetchNamespaceCopy('contact', language);
        const message =
          subject === 'aerophobia-byot'
            ? contactCopy?.aerophobiaByotPrefill
            : contactCopy?.aerophobiaTrackPrefill;
        if (message) {
          prefill = {
            subject: 'Aerophobia & CBT Consultation',
            message,
          };
        }
      } else if (subject === 'fundraising') {
        const worldTourCopy = await fetchNamespaceCopy('world-tour-80', language);
        if (worldTourCopy?.fundraisingContactPrefill) {
          prefill = {
            subject: '80-Day World Tour Charity Campaign',
            message: worldTourCopy.fundraisingContactPrefill,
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
      if (!scrolledRef.current) {
        scrolledRef.current = true;
        const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        document.getElementById('contact-inquiry-form')?.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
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
