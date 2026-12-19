import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { RulesContentView } from '@/components/legal/RulesContentView';
import { RulesBodyHebrew } from '@/components/legal/rules/RulesBodyHebrew';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('rules');
}

export default async function RulesPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = await getServerNamespaceCopy('legal-pages', initialLanguage);
  return (
    <RulesContentView
      hebrewBody={<RulesBodyHebrew />}
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
    />
  );
}

