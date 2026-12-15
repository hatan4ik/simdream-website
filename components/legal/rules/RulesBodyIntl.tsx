'use client';

import React, { use } from 'react';
import { loadRulesCoreIntl, loadRulesExtraIntl } from '@/lib/legal/loaders-intl';
import type { RulesHeadings } from '@/lib/legal/rules-headings-he';
import type { LegalIntlLanguage } from '@/lib/legal/types';
import { LegalHashScroll } from '../shared/LegalHashScroll';
import { RulesSections } from './RulesSections';

/**
 * The rules clause text in English, Russian, French, Arabic, Spanish or German. CLIENT-ONLY:
 * loaded through `next/dynamic` with `ssr: false` from `RulesBody`, so none of it is in the Wix
 * worker. Both clauses 1 to 12 (with appendix) and clauses 13 to 15 load in the page language.
 * `LegalHashScroll` mounts with the text, so a deep link such as `/rules#definitions` scrolls once
 * the lazy body has arrived.
 */
export default function RulesBodyIntl({
  language,
  headings,
}: {
  language: LegalIntlLanguage;
  headings: RulesHeadings;
}) {
  // Start both loads before reading either, so they run in parallel.
  const corePromise = loadRulesCoreIntl(language);
  const extraPromise = loadRulesExtraIntl(language);
  const core = use(corePromise);
  const extra = use(extraPromise);

  return (
    <>
      <RulesSections language={language} core={core} coreLanguage={language} extra={extra} headings={headings} />
      <LegalHashScroll />
    </>
  );
}
