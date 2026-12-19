'use client';

import { useCallback, useId, useRef, useState } from 'react';
import type { BookingConsent } from '@/components/booking/hooks';
import { trackFunnelEvent } from '@/lib/analytics/track';
import { isHttpsCheckoutUrl } from '@/lib/wix/cart-v2-shared';
import {
  hasStoredWixMemberSession,
  isWixBrowserClientConfigured,
} from '@/lib/wix/member-client-config';
import { subscriptionPassMetaReturnPath, type SubscriptionPassMeta } from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { CONSENT_COPY_HE } from '@/lib/legal/consent-copy-he';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { useBfcacheReset } from '@/lib/ui/use-bfcache-reset';

/**
 * Starts the single-payment checkout of a flight track (consumer tracks on `/subscriptions`
 * and `/experiences`, PRO tracks on `/pro`). The server (`POST /api/subscriptions/checkout`)
 * resolves the Wix Pricing Plan; a signed-in Wix member is sent through the member checkout so
 * the order lands on their account, everyone else follows the hosted checkout URL, and any
 * failure falls back to Captain Dispatch with the chosen track pre-filled.
 */
export function useSubscriptionCheckout() {
  const [pendingPassId, setPendingPassId] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const consentCheckedRef = useRef(false);
  const [consentError, setConsentError] = useState('');
  const consentId = `${useId()}-consent-rules`;
  const inFlightRef = useRef(false);
  const { language } = useLanguage();
  const consentCopy = useNamespaceCopy('legal-consent', 'he', CONSENT_COPY_HE);

  const setRules = useCallback((accepted: boolean) => {
    consentCheckedRef.current = accepted;
    setConsentChecked(accepted);
    if (accepted) setConsentError('');
  }, []);

  const validateConsent = useCallback(
    (moveFocus: boolean): string | null => {
      if (consentCheckedRef.current) {
        setConsentError('');
        return null;
      }
      const message = consentCopy.rules.error;
      setConsentError(message);
      if (moveFocus && typeof document !== 'undefined') {
        document.getElementById(consentId)?.focus();
      }
      return message;
    },
    [consentCopy.rules.error, consentId]
  );

  const consent: BookingConsent = {
    id: consentId,
    checked: consentChecked,
    error: consentError,
    setRules,
    validate: validateConsent,
  };

  useBfcacheReset(() => {
    inFlightRef.current = false;
    setPendingPassId(null);
  });

  const buySubscription = async (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => {
    if (validateConsent(true)) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const passId = pass.id;
    trackFunnelEvent('track_checkout_started', {
      planId: passId,
      audience: pass.audience,
      locale: language,
    });
    setPendingPassId(passId);
    let clearRejected: ((err: unknown) => boolean) | null = null;
    let notifySessionChanged: (() => void) | null = null;
    let createRedirectSession:
      | (typeof import('@/lib/wix/member-client'))['createWixRedirectSession']
      | null = null;
    try {
      let wixClient: Awaited<ReturnType<typeof import('@/lib/wix/member-client')['getWixMemberClient']>> | null = null;
      let isMember = false;
      if (isWixBrowserClientConfigured() && hasStoredWixMemberSession()) {
        try {
          const memberModule = await import('@/lib/wix/member-client');
          clearRejected = memberModule.clearIfWixSessionRejected;
          notifySessionChanged = memberModule.notifyWixMemberSessionChanged;
          createRedirectSession = memberModule.createWixRedirectSession;
          wixClient = memberModule.getWixMemberClient();
          isMember = wixClient.auth.loggedIn();
        } catch {
          wixClient = null;
          isMember = false;
        }
      }

      const res = await fetch('/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: passId,
          wixMemberCheckout: isMember,
          language,
          consentAccepted: true,
          legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
          consentVersion: CONSENT_VERSION,
        }),
      });
      if (!res.ok) throw new Error('Checkout API failed');
      const data = (await res.json().catch(() => ({}))) as {
        wixMemberCheckout?: boolean;
        wixPlanId?: string;
        checkoutUrl?: string;
      };

      if (isMember && wixClient && createRedirectSession && data.wixMemberCheckout && data.wixPlanId) {
        try {
          const redirectSession = await createRedirectSession(wixClient, {
            paidPlansCheckout: { planId: data.wixPlanId },
            callbacks: {
              postFlowUrl: `${window.location.origin}${localizeInternalHref(subscriptionPassMetaReturnPath(pass), language)}`,
              thankYouPageUrl: `${window.location.origin}${localizeInternalHref('/subscriptions/thank-you', language)}`,
            },
            preferences: {
              additionalQueryParameters: { lang: language },
            },
          });
          const memberCheckoutUrl = redirectSession.redirectSession?.fullUrl;
          if (isHttpsCheckoutUrl(memberCheckoutUrl)) {
            window.location.assign(memberCheckoutUrl);
            return;
          }
        } catch (memberErr) {
          // Only fall back to anonymous hosted checkout when Wix explicitly rejected the member
          // session (401/403). Never silently downgrade a signed-in member on transient 5xx errors.
          if (clearRejected?.(memberErr)) {
            notifySessionChanged?.();
            const retryRes = await fetch('/api/subscriptions/checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                planId: passId,
                wixMemberCheckout: false,
                language,
                consentAccepted: true,
                legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
                consentVersion: CONSENT_VERSION,
              }),
            });
            if (retryRes.ok) {
              const retryData = (await retryRes.json().catch(() => ({}))) as { checkoutUrl?: string };
              if (isHttpsCheckoutUrl(retryData.checkoutUrl)) {
                window.location.href = retryData.checkoutUrl;
                return;
              }
            }
          }
          throw memberErr;
        }
      }

      if (isHttpsCheckoutUrl(data.checkoutUrl)) {
        window.location.href = data.checkoutUrl;
        return;
      }
      throw new Error('No checkout URL');
    } catch (err) {
      console.warn('Subscription checkout redirect failed, falling back to dispatch:', err);
      window.location.href = localizeInternalHref(`/contact?subject=subscription&plan=${passId}`, language);
    }
  };

  return { pendingPassId, buySubscription, consent };
}
