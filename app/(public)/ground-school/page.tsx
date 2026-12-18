import type { Metadata } from 'next';
import { GroundSchoolView } from '@/components/ground-school/GroundSchoolView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('groundSchool');
}

export default async function GroundSchoolPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialConsentCopy, initialSchedulerCopy, initialPageFaqs] = await Promise.all([
    getServerNamespaceCopy('ground-school', initialLanguage),
    getServerNamespaceCopy('legal-consent', initialLanguage),
    getServerNamespaceCopy('booking-scheduler', initialLanguage),
    getServerNamespaceCopy('page-faqs', initialLanguage),
  ]);
  return (
    <div data-typography="technical">
      <GroundSchoolView
        initialLanguage={initialLanguage}
        initialCopy={initialCopy}
        initialConsentCopy={initialConsentCopy}
        initialOpensInNewTab={initialSchedulerCopy.extras.opensInNewTab}
        initialPageFaqs={initialPageFaqs}
      />
    </div>
  );
}
