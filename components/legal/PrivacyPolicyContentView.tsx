'use client';

import React, { Suspense, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { LEGAL_PAGES_COPY_HE, type LegalPagesNamespaceCopy } from '@/lib/legal/page-copy-he';
import { LegalContactBox, LegalLoadingFallback } from './shared/LegalPagePrimitives';
import { PrivacyHeader } from './privacy/PrivacySections';

function PrivacyBodyLoading() {
  const { privacyPage } = useNamespaceCopy('legal-pages', 'he', LEGAL_PAGES_COPY_HE);
  return <LegalLoadingFallback label={privacyPage.loading} />;
}

// The server renders Hebrew only, so the other six languages' policy text is client-only.
const PrivacyBodyIntl = dynamic(() => import('./privacy/PrivacyBodyIntl'), { ssr: false, loading: PrivacyBodyLoading });

/**
 * `/privacy-policy`: header, the policy text for the visitor's language (table of contents and
 * sections) and the contact box. The Hebrew text arrives as the server-rendered `hebrewBody` slot
 * (`PrivacyBodyHebrew`, no Suspense boundary); every other language loads client-only via `PrivacyBodyIntl`.
 */
export function PrivacyPolicyContentView({
  hebrewBody,
  initialLanguage,
  initialCopy,
}: {
  hebrewBody: ReactNode;
  initialLanguage?: Language;
  initialCopy?: LegalPagesNamespaceCopy;
}) {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const { privacyPage: copy } = useNamespaceCopy(
    'legal-pages',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? LEGAL_PAGES_COPY_HE
  );

  return (
    <div className="flex-1 w-full min-w-0 py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10">
      <PrivacyHeader copy={copy} />
      {language === 'he' ? (
        <>{hebrewBody}</>
      ) : (
        <Suspense fallback={<LegalLoadingFallback label={copy.loading} />}>
          <PrivacyBodyIntl language={language} tocLabel={copy.tocLabel} />
        </Suspense>
      )}
      <LegalContactBox question={copy.contactOfficer} crossLinkHref={localHref('/rules')} crossLinkLabel={copy.rulesLink} />
    </div>
  );
}
