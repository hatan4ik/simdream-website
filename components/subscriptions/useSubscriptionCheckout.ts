'use client';

import { useRef, useState } from 'react';
import {
  hasStoredWixMemberSession,
  isWixBrowserClientConfigured,
} from '@/lib/wix/member-client-config';
import { subscriptionPassReturnPath, type SubscriptionPass } from '@/lib/data/subscription-passes';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';

/**
 * Starts the single-payment checkout of a flight track (consumer tracks on `/subscriptions`
 * and `/experiences`, PRO tracks on `/pro`). The server (`POST /api/subscriptions/checkout`)
 * resolves the Wix Pricing Plan; a signed-in Wix member is sent through the member checkout so
 * the order lands on their account, everyone else follows the hosted checkout URL, and any
 * failure falls back to Captain Dispatch with the chosen track pre-filled.
 */
export function useSubscriptionCheckout() {
  const [pendingPassId, setPendingPassId] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const { language } = useLanguage();

  const buySubscription = async (pass: Pick<SubscriptionPass, 'id' | 'audience'>) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const passId = pass.id;
    setPendingPassId(passId);
    try {
      let wixClient: Awaited<ReturnType<typeof import('@/lib/wix/member-client')['getWixMemberClient']>> | null = null;
      let isMember = false;
      if (isWixBrowserClientConfigured() && hasStoredWixMemberSession()) {
        try {
          const { getWixMemberClient } = await import('@/lib/wix/member-client');
          wixClient = getWixMemberClient();
          isMember = wixClient.auth.loggedIn();
        } catch {
          wixClient = null;
          isMember = false;
        }
      }

      const res = await fetch('/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: passId, wixMemberCheckout: isMember, language }),
      });
      if (!res.ok) throw new Error('Checkout API failed');
      const data = (await res.json().catch(() => ({}))) as {
        wixMemberCheckout?: boolean;
        wixPlanId?: string;
        checkoutUrl?: string;
      };

      if (isMember && wixClient && data.wixMemberCheckout && data.wixPlanId) {
        const redirectSession = await wixClient.redirects.createRedirectSession({
          paidPlansCheckout: { planId: data.wixPlanId },
          callbacks: {
            postFlowUrl: `${window.location.origin}${localizeInternalHref(subscriptionPassReturnPath(pass), language)}`,
            thankYouPageUrl: `${window.location.origin}${localizeInternalHref('/subscriptions/thank-you', language)}`,
          },
          preferences: {
            additionalQueryParameters: { lang: language },
          },
        });
        const memberCheckoutUrl = redirectSession.redirectSession?.fullUrl;
        if (memberCheckoutUrl) {
          window.location.assign(memberCheckoutUrl);
          return;
        }
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      throw new Error('No checkout URL');
    } catch (err) {
      console.warn('Subscription checkout redirect failed, falling back to dispatch:', err);
      window.location.href = localizeInternalHref(`/contact?subject=subscription&plan=${passId}`, language);
    }
  };

  return { pendingPassId, buySubscription };
}
