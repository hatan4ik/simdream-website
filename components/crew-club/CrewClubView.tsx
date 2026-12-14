'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { CREW_CLUB_COPY_HE } from '@/lib/loyalty/copy/he';
import type { CrewClubCopy } from '@/lib/loyalty/copy/types';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { POINTS_GUIDE_COPY_HE, type PointsGuideCopy } from '@/lib/loyalty/points-guide-he';
import { siteUrl } from '@/lib/seo/site-routes';
import { CrewClubEarnBurnSection, CrewClubWingmanSection } from './CrewClubEarnBurnSection';
import { CrewClubHero } from './CrewClubHero';
import { CrewClubRanksSection } from './CrewClubRanksSection';
import { WingmanFriendClaimCard } from './WingmanFriendClaimCard';

interface CrewClubViewProps {
  initialLanguage?: Language;
  initialCopy?: CrewClubCopy;
  initialPointsGuideCopy?: PointsGuideCopy;
  initialDashboardVouchersCopy?: DashboardVouchersCopy;
}

export function CrewClubView({
  initialLanguage,
  initialCopy,
  initialPointsGuideCopy,
  initialDashboardVouchersCopy,
}: CrewClubViewProps = {}) {
  const { language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy(
    'crew-club',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? CREW_CLUB_COPY_HE
  );
  const pointsGuideCopy = useNamespaceCopy(
    'points-guide',
    initialPointsGuideCopy ? (initialLanguage ?? 'he') : 'he',
    initialPointsGuideCopy ?? POINTS_GUIDE_COPY_HE
  );
  const vouchersCopy = useNamespaceCopy(
    'dashboard-vouchers',
    initialDashboardVouchersCopy ? (initialLanguage ?? 'he') : 'he',
    initialDashboardVouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );

  const canonicalUrl = siteUrl(FACILITY_INFO.primaryDomain, localizeInternalHref('/crew-club', language));

  return (
    <div className="flex-1 w-full min-w-0 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <CrewClubHero copy={copy} guideCopy={pointsGuideCopy} />

      <Suspense fallback={null}>
        <WingmanFriendClaimCard vouchersCopy={vouchersCopy} />
      </Suspense>

      {/* #earn + #redeem */}
      <CrewClubEarnBurnSection copy={copy} guideCopy={pointsGuideCopy} />

      {/* #ranks (unified 2×2 Rank & Rewards cards) */}
      <CrewClubRanksSection copy={copy} guideCopy={pointsGuideCopy} />

      {/* #wingman (2-card referral split) */}
      <CrewClubWingmanSection copy={copy} />

      {/* VISIBLE FAQ ACCORDION + SYNCED FAQPAGE JSON-LD */}
      <FaqAccordion
        groupName="crew-club-faq"
        id="faq"
        titleId="crew-faq-title"
        eyebrow={copy.faqEyebrow}
        title={copy.faqTitle}
        subtitle={copy.faqLead}
        faqs={copy.faqs}
        canonicalUrl={canonicalUrl}
        language={language}
        useBidiText
        eyebrowClassName="inline-flex items-center gap-1.5 text-sky-400 text-xs font-medium"
        subtitleClassName="text-sm sm:text-base text-slate-300"
        sectionClassName="scroll-mt-28 max-w-3xl mx-auto space-y-6"
        dataAttribute="crew-club"
      />

      {/* ONE-OFFER-PER-BOOKING / KEY PROGRAM RULES */}
      <section id="terms" aria-labelledby="crew-terms-title" className="scroll-mt-28 space-y-5" data-crew-club-terms>
        <h2 id="crew-terms-title" className="text-2xl sm:text-3xl font-bold text-white">
          <BidiText text={copy.finePrintTitle} />
        </h2>
        <ul className="space-y-3">
          {copy.finePrintItems.map((item) => (
            <li key={item} className="flex gap-3 text-sm sm:text-base leading-relaxed text-slate-300">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
              <span>
                <BidiText text={item} />
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={localHref('/rules#loyalty')}
            data-ui-control="button"
            data-button-variant="ghost"
            className={buttonClassName('ghost', 'md')}
          >
            <span>{copy.finePrintRulesLink}</span>
            <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
          <Link
            href={localHref('/offers')}
            data-ui-control="button"
            data-button-variant="ghost"
            className={buttonClassName('ghost', 'md')}
          >
            <span>{copy.finePrintOffersLink}</span>
            <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* BOTTOM CONVERSION CTA */}
      <section
        aria-labelledby="crew-cta-title"
        className="rounded-3xl border border-sky-500/25 bg-slate-900/80 p-8 sm:p-10 text-center space-y-5 sd-panel-lift"
        data-crew-club-cta
      >
        <div className="space-y-2 max-w-2xl mx-auto">
          <h2 id="crew-cta-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.ctaTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            <BidiText text={copy.ctaBody} />
          </p>
        </div>
        <div className="flex flex-row flex-wrap items-center justify-center gap-3">
          <Link
            href={localHref('/book')}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            {copy.ctaPrimary}
          </Link>
          <Link
            href={localHref('/dashboard')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg')}
          >
            {copy.ctaSecondary}
          </Link>
        </div>
      </section>
    </div>
  );
}
