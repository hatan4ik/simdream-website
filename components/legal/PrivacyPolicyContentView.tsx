'use client';

import React, { Suspense, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import { PRIVACY_PAGE_COPY } from '@/lib/legal/page-copy';
import { LegalContactBox, LegalLoadingFallback } from './shared/LegalPagePrimitives';
import { PrivacyHeader } from './privacy/PrivacySections';

function PrivacyBodyLoading() {
  const { language } = useLanguage();
  const copy = PRIVACY_PAGE_COPY[language] || PRIVACY_PAGE_COPY.en;
  return <LegalLoadingFallback label={copy.loading} />;
}

// The server renders Hebrew only, so the other six languages' policy text is client-only.
const PrivacyBodyIntl = dynamic(() => import('./privacy/PrivacyBodyIntl'), { ssr: false, loading: PrivacyBodyLoading });

/**
 * `/privacy-policy`: header, the policy text for the visitor's language (table of contents and
 * sections) and the contact box. The Hebrew text arrives as the server-rendered `hebrewBody` slot
 * (`PrivacyBodyHebrew`, no Suspense boundary); every other language loads client-only via `PrivacyBodyIntl`.
 */
export function PrivacyPolicyContentView({ hebrewBody }: { hebrewBody: ReactNode }) {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = PRIVACY_PAGE_COPY[language] || PRIVACY_PAGE_COPY.en;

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
