'use client';

import React, { Suspense, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import { RULES_PAGE_COPY } from '@/lib/legal/page-copy';
import { LegalContactBox, LegalLoadingFallback } from './shared/LegalPagePrimitives';
import { RulesHeader, RulesHighlights, RulesNotice, RulesToc } from './rules/RulesSections';

function RulesBodyLoading() {
  const { language } = useLanguage();
  const copy = RULES_PAGE_COPY[language] || RULES_PAGE_COPY.en;
  return <LegalLoadingFallback label={copy.loading} />;
}

// The server renders Hebrew only, so the other six languages' clause text is client-only: this
// import stays out of the server graph and so out of the Wix worker.
const RulesBodyIntl = dynamic(() => import('./rules/RulesBodyIntl'), { ssr: false, loading: RulesBodyLoading });

/**
 * `/rules`: header, highlights, language notice, table of contents, the clause text for the
 * visitor's language and the contact box. The Hebrew text arrives as the server-rendered
 * `hebrewBody` slot (`RulesBodyHebrew`, without a Suspense boundary so clause IDs never duplicate
 * during early hydration); every other language is loaded in the browser via `RulesBodyIntl`.
 */
export function RulesContentView({ hebrewBody }: { hebrewBody: ReactNode }) {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = RULES_PAGE_COPY[language] || RULES_PAGE_COPY.en;

  return (
    <div className="flex-1 w-full min-w-0 py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10">
      <RulesHeader copy={copy} />
      <RulesHighlights copy={copy} />
      {copy.translationNotice ? <RulesNotice text={copy.translationNotice} /> : null}
      <RulesToc language={language} label={copy.tocLabel} />
      {language === 'he' ? (
        <>{hebrewBody}</>
      ) : (
        <Suspense fallback={<LegalLoadingFallback label={copy.loading} />}>
          <RulesBodyIntl language={language} />
        </Suspense>
      )}
      <LegalContactBox question={copy.contactQuestion} crossLinkHref={localHref('/privacy-policy')} crossLinkLabel={copy.privacyLink} />
    </div>
  );
}
