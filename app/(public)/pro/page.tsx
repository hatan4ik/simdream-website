import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { ProSessionsView } from '@/components/pro/ProSessionsView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('pro');
}

export default async function ProPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialPassesCopy] = await Promise.all([
    getServerNamespaceCopy('pro', initialLanguage),
    getServerNamespaceCopy('subscription-passes', initialLanguage),
  ]);
  return (
    <div data-typography="technical">
      <ProSessionsView
        initialLanguage={initialLanguage}
        initialCopy={initialCopy}
        initialPassesCopy={initialPassesCopy}
      />
    </div>
  );
}
