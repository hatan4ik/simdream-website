import type { Metadata } from 'next';
import { AboutExperienceView } from '@/components/about/AboutExperienceView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('about');
}

export default async function AboutPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = await getServerNamespaceCopy('about', initialLanguage);
  return <AboutExperienceView initialLanguage={initialLanguage} initialCopy={initialCopy} />;
}
