import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { PrivacyPolicyContentView } from '@/components/legal/PrivacyPolicyContentView';
import { PrivacyBodyHebrew } from '@/components/legal/privacy/PrivacyBodyHebrew';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('privacy');
}

export default async function PrivacyPolicyPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = await getServerNamespaceCopy('legal-pages', initialLanguage);
  return (
    <PrivacyPolicyContentView
      hebrewBody={<PrivacyBodyHebrew />}
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
    />
  );
}

