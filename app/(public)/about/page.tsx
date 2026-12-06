import type { Metadata } from 'next';
import { AboutExperienceView } from '@/components/about/AboutExperienceView';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('about');
}

export default function AboutPage() {
  return <AboutExperienceView />;
}
