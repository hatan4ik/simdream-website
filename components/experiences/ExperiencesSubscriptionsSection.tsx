'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Award, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import type { BookingConsent } from '@/components/booking/hooks';
import { ConsumerScopeNotice } from '@/components/subscriptions/ConsumerScopeNotice';
import {
  TrackCheckoutModal,
  type TrackCheckoutTarget,
} from '@/components/subscriptions/TrackCheckoutModal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { formatSavePercentPitch } from '@/lib/catalog/discount-pitch';
import { formatCurrency } from '@/lib/utils';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import type { FlightAddon } from '@/types';
import {
  CONSUMER_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  type SubscriptionPassMeta,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';

interface ExperiencesSubscriptionsSectionProps {
  language: Language;
  initialLanguage?: Language;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  isRTL: boolean;
  minutesTimeLabel: string;
  localizedAddons: readonly FlightAddon[];
  localHref: (href: string) => string;
  pendingPassId: string | null;
  consent: BookingConsent;
  onBuySubscription: (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => void;
}

export function ExperiencesSubscriptionsSection({
  language,
  initialLanguage,
  initialPassesCopy,
  initialConsentCopy,
  isRTL,
  minutesTimeLabel,
  localizedAddons,
  localHref,
  pendingPassId,
  consent,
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
  const subscriptionPasses = CONSUMER_SUBSCRIPTION_PASSES_META.map((pass) => ({
    ...pass,
    copy: passesNamespaceCopy.passes[pass.id],
    financials: getSubscriptionPassMetaFinancials(pass),
    trainingAddons: pass.trainingAddonIds.map((addonId) => localizedAddons.find((addon) => addon.id === addonId)),
  }));

  return (
    <section className="space-y-8 pt-4">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <Badge variant="sky">{subscriptionCopy.badge}</Badge>
        <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">
          {subscriptionCopy.title}
        </h2>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          {subscriptionCopy.subtitle}
        </p>
      </div>

      <ConsumerScopeNotice language={language} isRTL={isRTL} localHref={localHref} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {subscriptionPasses.map((pass) => (
          <Card
            key={pass.id}
            borderAccent={pass.sessions === 10 ? 'sky' : 'none'}
            className="flex flex-col gap-6 backdrop-blur-none sd-card-lift"
            data-subscription-pass={pass.id}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={pass.sessions === 10 ? 'sky' : 'slate'}>
                    <bdi dir="ltr" className="tabular-nums">{pass.sessions} × {pass.sessionMinutes}</bdi> {minutesTimeLabel}
                  </Badge>
                  {pass.financials.savingsPercent > 0 && (
                    <Badge variant="emerald" className="tabular-nums font-semibold" data-track-discount-pitch>
                      {formatSavePercentPitch(language, pass.financials.savingsPercent)}
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  <span dir="ltr" className="tabular-nums">{pass.sessions * pass.sessionMinutes}</span>{' '}
                  {subscriptionCopy.totalFlightTimeLabel}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white">{pass.copy.title}</h3>
              <p className="text-sm leading-relaxed text-slate-300">{pass.copy.summary}</p>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-4 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-3xl font-bold tabular-nums text-white">{formatCurrency(pass.priceIls)}</span>
                <span className="text-xs text-slate-400">{subscriptionCopy.flexibilityLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span className="tabular-nums">
                  {subscriptionCopy.standardValueLabel}: {formatCurrency(pass.financials.standardValueIls)}
                </span>
                <span className="text-sky-300 tabular-nums">
                  {subscriptionCopy.savingsLabel}: {formatCurrency(pass.financials.savingsIls)} ({pass.financials.savingsPercent}%)
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>{pass.sessions} {subscriptionCopy.sessionLabel}</span>
                <span>{pass.sessions * pass.sessionMinutes} {subscriptionCopy.totalFlightTimeLabel}</span>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-white">{subscriptionCopy.curriculumLabel}</p>
              <ul className="space-y-2 text-sm text-slate-200">
                {pass.copy.curriculum.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
              <p className="text-sm font-semibold text-white">{subscriptionCopy.trainingModulesLabel}</p>
              <p className="text-xs leading-relaxed text-slate-300">{subscriptionCopy.trainingModulesDescription}</p>
              <ul className="space-y-2 text-sm text-slate-200">
                {pass.trainingAddons.map((addon) =>
                  addon ? (
                    <li key={addon.id} className="flex items-start gap-2">
                      <Award className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>{addon.name}</span>
                    </li>
                  ) : null
                )}
              </ul>
            </div>

            <div className="mt-auto space-y-3">
              <p className="text-xs leading-relaxed text-slate-400">{subscriptionCopy.educationalDisclosure}</p>
              <Button
                variant={pass.sessions === 10 ? 'primary' : 'outline'}
                className="w-full"
                onClick={() => {
                  consent.setRules(false);
                  setCheckoutTarget({ pass, title: pass.copy.title });
                }}
                disabled={pendingPassId === pass.id}
                data-action="buy-subscription"
              >
                {pendingPassId === pass.id ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{subscriptionCopy.redirectingToPayment}</span>
                  </span>
                ) : (
                  <>
                    <span>{subscriptionCopy.requestEnrollment}</span>
                    <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
                  </>
                )}
              </Button>
              <Link
                href={localHref(`/contact?subject=subscription&plan=${pass.id}`)}
                className="text-xs text-slate-400 hover:text-sky-400 text-center block pt-1 underline"
              >
                <span>{subscriptionCopy.consultDispatch}</span>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <TrackCheckoutModal
        target={checkoutTarget}
        language={language}
        initialLanguage={initialLanguage}
        initialConsentCopy={initialConsentCopy}
        isRTL={isRTL}
        consent={consent}
        isPending={Boolean(checkoutTarget && pendingPassId === checkoutTarget.pass.id)}
        localHref={localHref}
        onClose={() => setCheckoutTarget(null)}
        onConfirm={onBuySubscription}
      />
    </section>
  );
}
