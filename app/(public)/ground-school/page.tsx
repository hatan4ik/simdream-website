import type { Metadata } from 'next';
import { GroundSchoolView } from '@/components/ground-school/GroundSchoolView';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('groundSchool');
}

export default function GroundSchoolPage() {
  return (
    <div data-typography="technical">
      <GroundSchoolView />
    </div>
  );
}
