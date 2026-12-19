'use client';

import React, { Suspense, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { LEGAL_PAGES_COPY_HE, type LegalPagesNamespaceCopy } from '@/lib/legal/page-copy-he';
import { LegalContactBox, LegalLoadingFallback } from './shared/LegalPagePrimitives';
import { RulesHeader, RulesHighlights, RulesNotice, RulesToc } from './rules/RulesSections';

function RulesBodyLoading() {
  const { rulesPage } = useNamespaceCopy('legal-pages', 'he', LEGAL_PAGES_COPY_HE);
  return <LegalLoadingFallback label={rulesPage.loading} />;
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
export function RulesContentView({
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
  const { rulesPage: copy, rulesHeadings } = useNamespaceCopy(
    'legal-pages',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? LEGAL_PAGES_COPY_HE
  );

  return (
    <div className="flex-1 w-full min-w-0 py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10">
      <RulesHeader copy={copy} />
      <RulesHighlights copy={copy} />
      {copy.translationNotice ? <RulesNotice text={copy.translationNotice} /> : null}
      <RulesToc label={copy.tocLabel} headings={rulesHeadings} />
      {language === 'he' ? (
        <>{hebrewBody}</>
      ) : (
        <Suspense fallback={<LegalLoadingFallback label={copy.loading} />}>
          <RulesBodyIntl language={language} headings={rulesHeadings} />
        </Suspense>
      )}
      <LegalContactBox question={copy.contactQuestion} crossLinkHref={localHref('/privacy-policy')} crossLinkLabel={copy.privacyLink} />
    </div>
  );
}
