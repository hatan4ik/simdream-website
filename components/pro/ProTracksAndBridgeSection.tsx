'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, Award, CheckCircle2, ChevronDown, Loader2, TrendingUp } from 'lucide-react';
import type { BookingConsent } from '@/components/booking/hooks';
import type { TrackCheckoutUiCopy } from '@/components/subscriptions/track-checkout-copy';
import type { TrackCheckoutTarget } from '@/components/subscriptions/TrackCheckoutModal';

const TrackCheckoutModal = dynamic(
  () => import('@/components/subscriptions/TrackCheckoutModal').then((m) => m.TrackCheckoutModal),
  { ssr: false }
);
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatSavePercentPitch } from '@/lib/catalog/discount-pitch';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import type { SubscriptionPassCopy, SubscriptionPassMeta } from '@/lib/data/subscription-passes-meta';
import { formatCurrency } from '@/lib/utils';
import type { ProCopy } from './pro-copy';

interface ResolvedProTrack {
  sourcePass: SubscriptionPassMeta;
  localizedCopy: SubscriptionPassCopy;
  financials: {
    standardValueIls: number;
    savingsIls: number;
    savingsPercent: number;
  };
  baseDiscountPercent: number;
}

interface ProTracksAndBridgeSectionProps {
  copy: ProCopy;
  checkoutCopy: TrackCheckoutUiCopy;
  language: Language;
  isRTL: boolean;
  localHref: (path: string) => string;
  proTracks: ResolvedProTrack[];
  pendingPassId: string | null;
  consent: BookingConsent;
  initialLanguage?: Language;
  initialConsentCopy?: ConsentCopy;
  onBuyTrack: (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => void;
}

export function ProTracksAndBridgeSection({
  copy,
  checkoutCopy,
  language,
  isRTL,
  localHref,
  proTracks,
  pendingPassId,
  consent,
  initialLanguage,
  initialConsentCopy,
  onBuyTrack,
}: ProTracksAndBridgeSectionProps) {
  const [checkoutTarget, setCheckoutTarget] = useState<TrackCheckoutTarget | null>(null);

  const openTrackCheckout = (track: SubscriptionPassMeta, title: string) => {
    consent.setRules(false);
    setCheckoutTarget({ pass: track, title });
  };

  return (
    <>
      {/* 4. FACILITY & BOEING 737 MAX COCKPIT SPECIFICATIONS (CLEAN DISCLOSURE DRAWER) */}
      <section className="pt-4 border-t border-slate-900">
        <details className="group rounded-xl border border-slate-800/80 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
          <summary className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded">
            <span>{copy.techSpecsSummary}</span>
            <ChevronDown
              aria-hidden="true"
              className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180 shrink-0"
            />
          </summary>
          <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs leading-relaxed text-slate-400">
            <div>
              <p className="text-slate-300 font-semibold mb-1">
                {copy.techSpecsVisualsTitle}
              </p>
              <p>{copy.techSpecsVisualsDesc}</p>
            </div>
            <div>
              <p className="text-slate-300 font-semibold mb-1">
                {copy.techSpecsControlsTitle}
              </p>
              <p>{copy.techSpecsControlsDesc}</p>
            </div>
            <div>
              <p className="text-slate-300 font-semibold mb-1">
                {copy.techSpecsLocationTitle}
              </p>
              <p>{copy.techSpecsLocationDesc}</p>
            </div>
          </div>
        </details>
      </section>

      {/* 4b. PRO TRACKS: MULTI-SESSION AIRLINE INTERVIEW PREP (sold only here, never on /subscriptions) */}
      <section id="pro-tracks" className="space-y-8 scroll-mt-24" data-pro-tracks>
        <div className="max-w-3xl space-y-3">
          <Badge variant="amber">{copy.proTracksBadge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">{copy.proTracksTitle}</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{copy.proTracksDesc}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {proTracks.map(({ sourcePass: track, localizedCopy, financials, baseDiscountPercent }) => (
            <Card
              key={track.id}
              borderAccent="amber"
              className="flex flex-col gap-6 bg-slate-950 sd-card-lift"
              data-subscription-pass={track.id}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="amber">
                    <span dir="ltr">{track.sessions} × {track.sessionMinutes}</span> PRO
                  </Badge>
                  {baseDiscountPercent > 0 && (
                    <Badge
                      variant="emerald"
                      className="tabular-nums font-semibold"
                      data-pro-track-discount-pitch
                    >
                      {formatSavePercentPitch(language, baseDiscountPercent)}
                    </Badge>
                  )}
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white">{localizedCopy.title}</h3>
                <p className="text-sm leading-relaxed text-slate-300">{localizedCopy.summary}</p>
              </div>

              {/* Price box: PRO-60 base-rate value and savings in ₪ and % */}
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <bdi dir="ltr" className="text-3xl sm:text-4xl font-bold tabular-nums text-white tracking-tight">
                    {formatCurrency(track.priceIls)}
                  </bdi>
                  <span className="text-xs font-medium tabular-nums text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-full">
                    <bdi dir="ltr">{formatCurrency(Math.round(track.priceIls / track.sessions))}</bdi> / {copy.proTracksPerSessionLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                  <span className="tabular-nums">
                    {copy.proTracksStandardValueLabel}: <s><bdi dir="ltr">{formatCurrency(financials.standardValueIls)}</bdi></s>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold tabular-nums" data-pro-track-savings>
                    <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    {copy.proTracksSavingsLabel}: <bdi dir="ltr">{formatCurrency(financials.savingsIls)} ({financials.savingsPercent}%)</bdi>
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  <span dir="ltr">{track.sessions}</span>{' '}
                  {track.sessions >= 2 && track.sessions <= 4 && copy.proTracksSessionsFewLabel
                    ? copy.proTracksSessionsFewLabel
                    : copy.proTracksSessionsLabel}{' '}
                  • {copy.proTracksFlexibility}
                </div>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-200">
                {localizedCopy.curriculum.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-2 space-y-3">
                <p className="text-xs leading-relaxed text-slate-400">{copy.proTracksDisclosure}</p>
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => openTrackCheckout(track, localizedCopy.title)}
                  disabled={pendingPassId === track.id}
                  data-action="buy-subscription"
                >
                  {pendingPassId === track.id ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{copy.proTracksRedirecting}</span>
                    </span>
                  ) : (
                    <>
                      <span>{copy.proTracksCta}</span>
                      <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </>
                  )}
                </Button>
                <Link
                  href={localHref(`/contact?subject=subscription&plan=${track.id}`)}
                  className="text-xs text-slate-400 hover:text-amber-300 text-center inline-flex min-h-11 w-full items-center justify-center pt-1 underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <span>{copy.proTracksDispatch}</span>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 5. BOTTOM BRIDGE TO RECREATIONAL PACKAGES & B2B WORKSHOPS */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 sd-panel-lift">
        <div className="space-y-1 text-center md:text-start">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-sky-400 font-semibold">
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>{copy.b2cBridgeBadge}</span>
          </div>
          <h3 className="text-xl font-bold text-white">
            {copy.b2cBridgeTitle}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link href={localHref('/experiences')} data-ui-control="button" data-button-variant="secondary" className={buttonClassName('secondary', 'sm')}>
            <span>{copy.b2cBtn}</span>
          </Link>
          <Link href={localHref('/workshops')} data-ui-control="button" data-button-variant="outline" className={buttonClassName('outline', 'sm')}>
            <span>{copy.b2bBtn}</span>
          </Link>
        </div>
      </section>
      {checkoutTarget && (
        <TrackCheckoutModal
          target={checkoutTarget}
          copy={checkoutCopy}
          initialLanguage={initialLanguage}
          initialConsentCopy={initialConsentCopy}
          isRTL={isRTL}
          consent={consent}
          isPending={pendingPassId === checkoutTarget.pass.id}
          localHref={localHref}
          onClose={() => setCheckoutTarget(null)}
          onConfirm={onBuyTrack}
        />
      )}
    </>
  );
}
