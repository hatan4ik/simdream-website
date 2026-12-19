import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { AccessibilityView } from '@/components/legal/AccessibilityView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('accessibility');
}

export default async function AccessibilityPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = await getServerNamespaceCopy('accessibility', initialLanguage);
  return <AccessibilityView initialLanguage={initialLanguage} initialCopy={initialCopy} />;
}
