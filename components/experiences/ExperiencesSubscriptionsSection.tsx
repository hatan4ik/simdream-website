'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import type { BookingConsent } from '@/components/booking/hooks';
import { ConsumerScopeNotice } from '@/components/subscriptions/ConsumerScopeNotice';
import { SubscriptionPassCard } from '@/components/subscriptions/SubscriptionPassCard';
import type { TrackCheckoutTarget } from '@/components/subscriptions/TrackCheckoutModal';

const TrackCheckoutModal = dynamic(
  () => import('@/components/subscriptions/TrackCheckoutModal').then((m) => m.TrackCheckoutModal),
  { ssr: false }
);
import { Badge } from '@/components/ui/Badge';
import { WorldTour80Section } from '@/components/world-tour';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import type { FlightAddon } from '@/types';
import {
  STANDARD_CONSUMER_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  type SubscriptionPassMeta,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import type { WorldTour80NamespaceCopy } from '@/lib/data/world-tour-80-meta';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';

interface ExperiencesSubscriptionsSectionProps {
  language: Language;
  initialLanguage?: Language;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  initialWorldTourCopy?: WorldTour80NamespaceCopy;
  isRTL: boolean;
  minutesTimeLabel: string;
  localizedAddons: readonly FlightAddon[];
  localHref: (href: string) => string;
  pendingPassId: string | null;
  consent: BookingConsent;
  showSubscriptionsGrid?: boolean;
  showWorldTour?: boolean;
  onBuySubscription: (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => void;
}

export function ExperiencesSubscriptionsSection({
  language,
  initialLanguage,
  initialPassesCopy,
  initialConsentCopy,
  initialWorldTourCopy,
  isRTL,
  minutesTimeLabel,
  localizedAddons,
  localHref,
  pendingPassId,
  consent,
  showSubscriptionsGrid = true,
  showWorldTour = true,
  onBuySubscription,
}: ExperiencesSubscriptionsSectionProps) {
  const [checkoutTarget, setCheckoutTarget] = useState<TrackCheckoutTarget | null>(null);
  const passesNamespaceCopy = useNamespaceCopyForLanguage(
    'subscription-passes',
    language,
    initialLanguage,
    initialPassesCopy
  );
  const subscriptionCopy = passesNamespaceCopy.section;
  const cardPageCopy = {
    minutesLabel: minutesTimeLabel,
    totalMinutesLabel:
      language === 'ru' && !subscriptionCopy.totalFlightTimeLabel.startsWith(minutesTimeLabel)
        ? `${minutesTimeLabel} · ${subscriptionCopy.totalFlightTimeLabel}`
        : subscriptionCopy.totalFlightTimeLabel,
  };
  const subscriptionPasses = STANDARD_CONSUMER_SUBSCRIPTION_PASSES_META.map((sourcePass) => ({
    sourcePass,
    resolved: {
      ...sourcePass,
      copy: passesNamespaceCopy.passes[sourcePass.id],
      financials: getSubscriptionPassMetaFinancials(sourcePass),
      trainingAddons: sourcePass.trainingAddonIds.map((addonId) =>
        localizedAddons.find((addon) => addon.id === addonId)
      ),
    },
  }));

  return (
    <section className="space-y-8 pt-4">
      {showSubscriptionsGrid && (
        <>
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <Badge variant="sky">{subscriptionCopy.badge}</Badge>
            <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">
              {subscriptionCopy.title}
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {subscriptionCopy.subtitle}
            </p>
          </div>

          <ConsumerScopeNotice copy={passesNamespaceCopy.checkout} isRTL={isRTL} localHref={localHref} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {subscriptionPasses.map(({ sourcePass, resolved }) => (
              <SubscriptionPassCard
                key={sourcePass.id}
                pass={resolved}
                sourcePass={sourcePass}
                pageCopy={cardPageCopy}
                sectionCopy={subscriptionCopy}
                language={language}
                isRTL={isRTL}
                isPending={pendingPassId === sourcePass.id}
                showTrainingModulesDescription
                onBuy={() => {
                  consent.setRules(false);
                  setCheckoutTarget({ pass: sourcePass, title: resolved.copy.title });
                }}
                consultHref={localHref(`/contact?subject=subscription&plan=${sourcePass.id}`)}
              />
            ))}
          </div>
        </>
      )}

      {showWorldTour && (
        <WorldTour80Section
          language={language}
          initialLanguage={initialLanguage}
          initialCopy={initialWorldTourCopy}
          initialPassesCopy={initialPassesCopy}
          isRTL={isRTL}
          localHref={localHref}
          pendingPassId={pendingPassId}
          onSelectTrack={(pass, title) => {
            consent.setRules(false);
            setCheckoutTarget({ pass, title });
          }}
        />
      )}

      {checkoutTarget && (
        <TrackCheckoutModal
          target={checkoutTarget}
          copy={passesNamespaceCopy.checkout}
          initialLanguage={initialLanguage}
          initialConsentCopy={initialConsentCopy}
          isRTL={isRTL}
          consent={consent}
          isPending={pendingPassId === checkoutTarget.pass.id}
          localHref={localHref}
          onClose={() => setCheckoutTarget(null)}
          onConfirm={onBuySubscription}
        />
      )}
    </section>
  );
}
