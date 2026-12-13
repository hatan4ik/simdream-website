import { createHash } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrivacyHeader, PrivacySections } from '@/components/legal/privacy/PrivacySections';
import { RulesHeader, RulesHighlights, RulesNotice, RulesSections, RulesToc } from '@/components/legal/rules/RulesSections';
import { LegalContactBox } from '@/components/legal/shared/LegalPagePrimitives';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LEGAL_PATHS, RULES_EXTRA_SECTION_IDS, RULES_SECTIONS } from '@/lib/legal/anchors';
import { CONSENT_COPY } from '@/lib/legal/consent-copy';
import { loadPrivacyHe, loadRulesCoreHe, loadRulesExtraHe, memoLoad } from '@/lib/legal/loaders';
import { loadPrivacyIntl, loadRulesCoreIntl, loadRulesExtraIntl } from '@/lib/legal/loaders-intl';
import { PRIVACY_PAGE_COPY, RULES_PAGE_COPY } from '@/lib/legal/page-copy';
import {
  FREE_RESCHEDULE_NOTICE_HOURS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS,
} from '@/lib/legal/policy-constants';
import { RULES_HEADINGS } from '@/lib/legal/rules-headings';
import type { LegalIntlLanguage, LegalLanguage } from '@/lib/legal/types';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import {
  ARABIC,
  FORBIDDEN_SCRIPTS,
  HEBREW,
  LANGUAGES,
  PRIVACY,
  RULES_CORE,
  RULES_EXTRA,
  allClauses,
  stringLeaves,
} from './_support/legal-fixtures';

// ---------------------------------------------------------------------------
// Legal content: clauses 1-16, anchors, privacy policy, script purity
// ---------------------------------------------------------------------------

/** The clause numbers of the owner's original rules (https://www.simdream.co.il/rules). */
const ORIGINAL_CLAUSE_NUMBERS = [
  ...Array.from({ length: 12 }, (_, i) => `1.${i + 1}`),
  ...['2.1', '2.2', '2.3'],
  ...Array.from({ length: 7 }, (_, i) => `3.${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `4.${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `5.${i + 1}`),
  ...Array.from({ length: 4 }, (_, i) => `6.${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `7.${i + 1}`),
  '8.1',
  ...['9.1', '9.2', '9.3'],
  '10.1',
  '11.1',
  '12.1',
];

const numbersOf = (body: { sections: ReadonlyArray<{ clauses: ReadonlyArray<{ number?: string }> }> }) =>
  body.sections.flatMap((section) => section.clauses.map((clause) => clause.number).filter((n): n is string => Boolean(n)));

const clauseText = (body: Parameters<typeof allClauses>[0], number: string) => {
  const clause = allClauses(body).find((candidate) => candidate.number === number);
  if (!clause) throw new Error(`clause ${number} missing`);
  return [clause.term, clause.text, ...(clause.items ?? [])].filter(Boolean).join(' ');
};

describe('rules: faithful port of the original numbering (clauses 1 to 12) in all seven languages', () => {
  it.each(LANGUAGES)('keeps every original clause number, in order, in %s', (language) => {
    expect(numbersOf(RULES_CORE[language])).toEqual(ORIGINAL_CLAUSE_NUMBERS);
  });

  it('keeps the privacy appendix as three unnumbered paragraphs in all seven languages', () => {
    for (const language of LANGUAGES) {
      const appendix = RULES_CORE[language].sections.find((section) => section.id === 'privacy-appendix');
      expect(appendix?.clauses).toHaveLength(3);
      expect(appendix?.clauses.every((clause) => clause.number === undefined)).toBe(true);
    }
  });

  it.each(LANGUAGES)('gives %s the same section ids, clause counts and list sizes as Hebrew', (language) => {
    const shape = (body: (typeof RULES_CORE)['he']) =>
      body.sections.map((section) => [section.id, section.clauses.map((clause) => clause.items?.length ?? 0)]);
    expect(shape(RULES_CORE[language])).toEqual(shape(RULES_CORE.he));
  });

  it('keeps the contractual figures of clauses 3 to 4 exactly as the owner wrote them in all seven languages', () => {
    expect(REFUND_WINDOW_DAYS).toBe(14);
    expect(REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION).toBe(2);
    expect(FREE_RESCHEDULE_NOTICE_HOURS).toBe(24);
    expect(RESCHEDULE_FEE_ILS).toBe(150);
    expect(SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS).toEqual({ 30: 450, 60: 650, 90: 850 });

    for (const language of LANGUAGES) {
      const core = RULES_CORE[language];
      expect(clauseText(core, '4.2'), language).toContain('150');
      expect(clauseText(core, '4.3'), language).toContain('14');
      expect(clauseText(core, '4.3'), language).toMatch(/\b2\b/);
      expect(clauseText(core, '4.3'), language).toContain('100%');
      const rates = allClauses(core).find((clause) => clause.number === '4.6')?.items ?? [];
      expect(rates, language).toHaveLength(3);
      expect(rates.join('|'), language).toContain('450');
      expect(rates.join('|'), language).toContain('650');
      expect(rates.join('|'), language).toContain('850');
    }
  });

  it('carries the clauses the previous page version had dropped: 3.2 voucher entry, 6.4 opt-out, 7.8 commercial use, 9.3 cookies', () => {
    const he = RULES_CORE.he;
    expect(clauseText(he, '3.2')).toContain('שובר');
    expect(clauseText(he, '3.2')).toContain('תבוטל באופן אוטומטי');
    expect(clauseText(he, '6.4')).toContain('Opt-out');
    expect(clauseText(he, '7.8')).toContain('שימוש מסחרי, פרסומי ופרסומי־תדמית');
    expect(clauseText(he, '9.3')).toContain('Cookies');
    const en = RULES_CORE.en;
    expect(clauseText(en, '3.2')).toContain('cancelled automatically');
    expect(clauseText(en, '6.4')).toContain('Opt-out');
    expect(clauseText(en, '7.8')).toContain('commercial, advertising and image-promotion use');
    expect(clauseText(en, '9.3')).toContain('Cookies');
    for (const language of LANGUAGES) {
      expect(clauseText(RULES_CORE[language], '6.4'), language).toContain('Opt-out');
      expect(clauseText(RULES_CORE[language], '9.3'), language).toMatch(/cookies/i);
    }
  });

  it('takes company number, address, e-mail and the age and timing rules from the facility registry in all seven languages', () => {
    for (const language of LANGUAGES) {
      const core = RULES_CORE[language];
      expect(clauseText(core, '1.1'), language).toContain(FACILITY_INFO.companyRegistrationNumber);
      expect(clauseText(core, '10.1'), language).toContain(FACILITY_INFO.contact.email);
      expect(clauseText(core, '3.5'), language).toContain(String(FACILITY_INFO.requirements.arriveEarlyMinutes));
      expect(clauseText(core, '3.5'), language).toContain(String(FACILITY_INFO.requirements.lateThresholdMinutes));
      expect(clauseText(core, '3.6'), language).toContain(String(FACILITY_INFO.requirements.minimumAgeYears));
      expect(clauseText(core, '3.1'), language).toContain(String(FACILITY_INFO.requirements.minBookingCustomerAgeYears));
    }
  });
});

describe('rules: new clauses 13 to 16 in seven languages', () => {
  it('numbers the new clauses 13 to 16 without touching the original numbers', () => {
    for (const language of LANGUAGES) {
      expect(numbersOf(RULES_EXTRA[language])).toEqual([
        '13.1', '13.2', '13.3', '13.4',
        '14.1', '14.2', '14.3', '14.4', '14.5', '14.6', '14.7',
        '15.1', '15.2', '15.3', '15.4',
        '16.1', '16.2', '16.3', '16.4', '16.5',
      ]);
    }
  });

  it.each(LANGUAGES)('has the same structure in %s as in English', (language) => {
    const shape = (body: (typeof RULES_EXTRA)['en']) =>
      body.sections.map((section) => ({
        id: section.id,
        intro: Boolean(section.intro),
        clauses: section.clauses.map((clause) => ({
          number: clause.number,
          term: Boolean(clause.term),
          items: clause.items?.length ?? 0,
          action: clause.action?.href ?? null,
          added: clause.added ?? false,
          review: clause.needsLegalReview ?? false,
        })),
      }));
    expect(shape(RULES_EXTRA[language])).toEqual(shape(RULES_EXTRA.en));
  });

  it('exposes the four stable anchors', () => {
    expect(RULES_EXTRA_SECTION_IDS).toEqual(['refunds', 'media-release', 'consent', 'loyalty']);
    for (const language of LANGUAGES) {
      expect(RULES_EXTRA[language].sections.map((section) => section.id)).toEqual([
        'refunds', 'media-release', 'consent', 'loyalty',
      ]);
    }
  });

  it.each(LANGUAGES)('links clause 16.1 to /crew-club and covers Crew Club & Wingman rules in %s', (language) => {
    const c1 = allClauses(RULES_EXTRA[language]).find((candidate) => candidate.number === '16.1');
    expect(c1?.action?.href).toBe('/crew-club');
    expect(c1?.action?.label.trim()).not.toBe('');
    expect(clauseText(RULES_EXTRA[language], '16.1')).toContain('24');
    expect(clauseText(RULES_EXTRA[language], '16.1')).toContain('90');
    expect(clauseText(RULES_EXTRA[language], '16.2')).toContain('8.1');
    const c3 = clauseText(RULES_EXTRA[language], '16.3');
    for (const figure of ['25', '30', '50', '200', '300', '450', '800', '2,500']) expect(c3).toContain(figure);
    const c4 = clauseText(RULES_EXTRA[language], '16.4');
    for (const figure of ['50', '60', '24', '100', '10']) expect(c4).toContain(figure);
    const c5 = clauseText(RULES_EXTRA[language], '16.5');
    expect(c5).toContain('/rules#loyalty');
    expect(c5).toContain('/crew-club');
  });

  it.each(LANGUAGES)('links clause 13.1 to the unlisted refund form in %s', (language) => {
    const clause = allClauses(RULES_EXTRA[language]).find((candidate) => candidate.number === '13.1');
    expect(clause?.action?.href).toBe('/refund');
    expect(clause?.action?.href).toBe(LEGAL_PATHS.refundForm);
    expect(clause?.action?.label.trim()).not.toBe('');
  });

  it.each(LANGUAGES)('restates clauses 4.1 to 4.6 by reference and quotes the registry figures in %s', (language) => {
    const text = clauseText(RULES_EXTRA[language], '13.2');
    for (const figure of [REFUND_WINDOW_DAYS, REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION, FREE_RESCHEDULE_NOTICE_HOURS, RESCHEDULE_FEE_ILS]) {
      expect(text).toContain(String(figure));
    }
    for (const reference of ['4.1', '4.2', '4.3', '4.4', '4.6']) expect(text).toContain(reference);
  });

  it.each(LANGUAGES)('covers every point of the media release form in %s', (language) => {
    const section = RULES_EXTRA[language].sections.find((candidate) => candidate.id === 'media-release');
    expect(section?.intro?.length).toBeGreaterThan(100);
    const purposes = section?.clauses.find((clause) => clause.number === '14.2');
    expect(purposes?.items).toHaveLength(3);
    const joined = stringLeaves(section).map(([, text]) => text).join(' ');
    for (const platform of ['Facebook', 'Instagram', 'TikTok', 'YouTube']) expect(joined).toContain(platform);
    // Privacy Protection Law 5741-1981 and the defamation law 5725-1965 are named in the waiver of claims.
    expect(joined).toContain('1981');
    expect(joined).toContain('1965');
    // Adult declaration and parent or guardian approval for minors.
    expect(joined).toContain('18');
    expect(section?.clauses.map((clause) => clause.number)).toContain('14.6');
    // The written opt-out of clause 6.4 survives.
    expect(clauseText(RULES_EXTRA[language], '14.7')).toContain('6.4');
  });

  it('marks clauses that are not in the original text as added, and keeps the waiver text unmarked', () => {
    const extra = allClauses(RULES_EXTRA.en);
    expect(extra.filter((clause) => clause.added).map((clause) => clause.number)).toEqual([
      '13.1', '13.2', '13.3', '13.4', '14.7', '15.1', '15.2', '15.3', '15.4',
      '16.1', '16.2', '16.3', '16.4', '16.5',
    ]);
    expect(extra.filter((clause) => clause.needsLegalReview).map((clause) => clause.number)).toEqual([
      '13.4', '14.7', '15.2', '15.3', '15.4',
    ]);
  });
});

describe('headings and anchors', () => {
  it('has a non-empty heading for every rules section in every language', () => {
    for (const language of LANGUAGES) {
      expect(Object.keys(RULES_HEADINGS[language]).sort()).toEqual(RULES_SECTIONS.map((section) => section.id).sort());
      expect(Object.values(RULES_HEADINGS[language]).filter((heading) => heading.trim() === '')).toEqual([]);
    }
  });

  it('numbers the rules sections 1 to 16 plus an unnumbered appendix', () => {
    expect(RULES_SECTIONS.map((section) => section.number)).toEqual([
      '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '',
    ]);
  });

  it('renders every anchor the rest of the site links to', () => {
    const rendered = new Set([
      ...RULES_CORE.he.sections.map((section) => section.id),
      ...RULES_EXTRA.he.sections.map((section) => section.id),
    ]);
    expect([...rendered].sort()).toEqual(RULES_SECTIONS.map((section) => section.id).sort());
    for (const anchorPath of [LEGAL_PATHS.refunds, LEGAL_PATHS.mediaRelease, LEGAL_PATHS.consent, LEGAL_PATHS.loyalty]) {
      expect(rendered.has(anchorPath.split('#')[1])).toBe(true);
    }
  });
});

describe('privacy policy', () => {
  const SECTION_IDS = [
    'general', 'information-and-consent', 'purposes', 'third-parties', 'your-rights', 'security',
    'checkout-data', 'photos-and-video', 'cookies', 'version',
  ];

  it.each(LANGUAGES)('keeps the original six sections, then the added ones, in %s', (language) => {
    expect(PRIVACY[language].sections.map((section) => section.id)).toEqual(SECTION_IDS);
    expect(PRIVACY[language].sections.map((section) => section.number)).toEqual(SECTION_IDS.map((_, i) => String(i + 1)));
    expect(PRIVACY[language].sections.slice(0, 6).every((section) => !section.added)).toBe(true);
    expect(PRIVACY[language].sections.slice(6).every((section) => section.added)).toBe(true);
  });

  it.each(LANGUAGES)('has the same structure in %s as in English', (language) => {
    const shape = (body: (typeof PRIVACY)['en']) =>
      body.sections.map((section) => ({
        id: section.id,
        clauses: section.clauses.map((clause) => ({ term: Boolean(clause.term), items: clause.items?.length ?? 0, added: clause.added ?? false })),
      }));
    expect(shape(PRIVACY[language])).toEqual(shape(PRIVACY.en));
  });

  it.each(LANGUAGES)('discloses Wix, payment processors and Google / Meta, and names the contact e-mail in %s', (language) => {
    const all = stringLeaves(PRIVACY[language].sections.find((section) => section.id === 'third-parties')).map(([, text]) => text).join(' ');
    expect(all).toContain('Wix.com');
    expect(all).toContain('Google / Meta');
    const rights = stringLeaves(PRIVACY[language].sections.find((section) => section.id === 'your-rights')).map(([, text]) => text).join(' ');
    expect(rights).toContain(FACILITY_INFO.contact.email);
  });

  it.each(LANGUAGES)('describes the new data points, cookies and local storage honestly in %s', (language) => {
    const checkout = PRIVACY[language].sections.find((section) => section.id === 'checkout-data');
    expect(checkout?.clauses).toHaveLength(5);
    // The Ground School request clause (added with #114) is the last one; translations are flagged for review.
    expect(checkout?.clauses[4].term).toBeTruthy();
    if (language !== 'he' && language !== 'en') expect(checkout?.clauses[4].needsLegalReview).toBe(true);
    const cookies = PRIVACY[language].sections.find((section) => section.id === 'cookies');
    expect(cookies?.clauses).toHaveLength(3);
    // Google / Meta tools are mentioned only as consent-gated; the statistics clause is flagged for review.
    expect(cookies?.clauses[2].needsLegalReview).toBe(true);
    expect(PRIVACY[language].sections.find((section) => section.id === 'version')?.clauses).toHaveLength(1);
  });
});

describe('no cross-script contamination in any legal text (AGENTS.md section 5)', () => {
  type Document = [name: string, body: unknown, language: (typeof LANGUAGES)[number]];
  const documents: Document[] = [
    ...LANGUAGES.map((language): Document => [`rules-core.${language}`, RULES_CORE[language], language]),
    ...LANGUAGES.map((language): Document => [`rules-extra.${language}`, RULES_EXTRA[language], language]),
    ...LANGUAGES.map((language): Document => [`privacy.${language}`, PRIVACY[language], language]),
  ];

  it.each(documents)('%s uses only its own script', (_name, body, language) => {
    const violations = stringLeaves(body).flatMap(([leafPath, text]) =>
      FORBIDDEN_SCRIPTS[language].filter(({ pattern }) => pattern.test(text)).map(({ name }) => `${leafPath}: ${name}`)
    );
    expect(violations).toEqual([]);
  });

  it('keeps each document in the script of its language', () => {
    expect(stringLeaves(RULES_CORE.he).some(([, text]) => HEBREW.test(text))).toBe(true);
    expect(stringLeaves(RULES_CORE.ar).some(([, text]) => ARABIC.test(text))).toBe(true);
    expect(stringLeaves(RULES_CORE.ru).some(([, text]) => /[А-Яа-яЁё]/.test(text))).toBe(true);
    expect(stringLeaves(PRIVACY.ar).some(([, text]) => ARABIC.test(text))).toBe(true);
    expect(stringLeaves(RULES_EXTRA.ar).some(([, text]) => ARABIC.test(text))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Legal SSR rendering
// ---------------------------------------------------------------------------

const rulesHtml = (language: LegalLanguage) =>
  renderToStaticMarkup(
    React.createElement(RulesSections, { language, core: RULES_CORE[language], coreLanguage: language, extra: RULES_EXTRA[language] })
  );
const privacyHtml = (language: LegalLanguage) =>
  renderToStaticMarkup(React.createElement(PrivacySections, { language, body: PRIVACY[language], tocLabel: PRIVACY_PAGE_COPY[language].tocLabel }));
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ');

describe('rules page rendering', () => {
  it.each(LANGUAGES)('renders all seventeen sections with their anchors in %s', (language) => {
    const html = rulesHtml(language);
    for (const { id } of RULES_SECTIONS) expect(html).toContain(`id="${id}"`);
    // Clause deep links: new clauses and the original ones that were dropped before.
    for (const clauseId of [
      'clause-3-2', 'clause-4-6', 'clause-6-4', 'clause-7-8', 'clause-9-3',
      'clause-13-1', 'clause-14-1', 'clause-15-2', 'clause-16-1', 'clause-16-5',
    ]) {
      expect(html).toContain(`id="${clauseId}"`);
    }
  });

  it.each(LANGUAGES)('renders the new clauses 13 to 16 in the page language %s and the refund and Crew Club links', (language) => {
    const html = rulesHtml(language);
    expect(html).toContain('href="/refund"');
    expect(html).toContain(RULES_EXTRA[language].sections[0].clauses[0].action!.label);
    expect(html).toContain('href="/crew-club"');
    expect(html).toContain(RULES_EXTRA[language].sections[3].clauses[0].action!.label);
    expect(html).toContain('data-button-variant="outline"');
    // Clause 14.1 text is present in the page language.
    const grant = RULES_EXTRA[language].sections[1].clauses[0].text;
    expect(html).toContain(grant.slice(0, 40).replace(/&/g, '&amp;'));
  });

  it('renders clauses 1 to 12 (#definitions onward) in the page language for all seven languages without English fallback', () => {
    for (const language of LANGUAGES) {
      const html = rulesHtml(language);
      expect(html, language).not.toContain('lang="en" dir="ltr"');
      const defTerm = RULES_CORE[language].sections[0].clauses[0].term!;
      expect(html, language).toContain(defTerm);
      if (language !== 'he') expect(html, language).toContain('Simulation Systems (Israel) Sim Dream LTD');
    }
  });

  it.each(LANGUAGES)('keeps %s pages free of foreign-script letters in the rendered text', (language) => {
    const text = textOf(rulesHtml(language) + renderToStaticMarkup(React.createElement(RulesToc, { language, label: 'x' })));
    for (const { pattern, name } of FORBIDDEN_SCRIPTS[language]) {
      expect({ language, name, found: pattern.test(text) }).toEqual({ language, name, found: false });
    }
  });

  it('renders the table of contents with an anchor link for every section, titled in the page language', () => {
    for (const language of LANGUAGES) {
      const html = renderToStaticMarkup(React.createElement(RulesToc, { language, label: RULES_PAGE_COPY[language].tocLabel }));
      for (const { id } of RULES_SECTIONS) expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`aria-label="${RULES_PAGE_COPY[language].tocLabel}"`);
    }
    const hebrewToc = renderToStaticMarkup(React.createElement(RulesToc, { language: 'he', label: 'x' }));
    expect(hebrewToc).toMatch(HEBREW);
    const arabicToc = renderToStaticMarkup(React.createElement(RulesToc, { language: 'ar', label: 'x' }));
    expect(arabicToc).toMatch(ARABIC);
    expect(arabicToc).not.toMatch(HEBREW);
  });

  it('puts clause numbers in left-to-right spans so RTL pages keep them readable', () => {
    expect(rulesHtml('ar')).toContain('<span dir="ltr" class="inline-block font-mono font-semibold text-sky-400">14.1</span>');
  });

  it.each(LANGUAGES)('shows the document version in the %s header', (language) => {
    const html = renderToStaticMarkup(React.createElement(RulesHeader, { copy: RULES_PAGE_COPY[language] }));
    expect(html).toContain(`data-legal-version="${LEGAL_DOCUMENT_VERSION}"`);
    expect(html).toContain(RULES_PAGE_COPY[language].title.replace(/&/g, '&amp;'));
    expect(html).toContain(RULES_PAGE_COPY[language].versionLabel);
  });

  it.each(LANGUAGES)('keeps the %s header in the script of its language (the Hebrew company name only on the Hebrew page)', (language) => {
    const text = textOf(renderToStaticMarkup(React.createElement(RulesHeader, { copy: RULES_PAGE_COPY[language] })));
    for (const { pattern, name } of FORBIDDEN_SCRIPTS[language]) {
      expect({ language, name, found: pattern.test(text) }).toEqual({ language, name, found: false });
    }
    expect(HEBREW.test(text)).toBe(language === 'he');
    expect(text).toContain('516651031');
  });

  it('keeps the English page title that the navigation tests expect', () => {
    expect(RULES_PAGE_COPY.en.title).toMatch(/^Facility Rules, Terms & Conditions/);
    expect(PRIVACY_PAGE_COPY.en.title).toMatch(/^Privacy & Cookie Policy/);
  });

  it('shows the translation notice for all five translated non-Hebrew/non-English languages', () => {
    expect(RULES_PAGE_COPY.he.translationNotice).toBeNull();
    expect(RULES_PAGE_COPY.en.translationNotice).toBeNull();
    for (const language of ['ru', 'fr', 'ar', 'es', 'de'] as const) {
      const notice = RULES_PAGE_COPY[language].translationNotice;
      expect(notice, language).toBeTruthy();
      expect(renderToStaticMarkup(React.createElement(RulesNotice, { text: notice! }))).toContain('role="note"');
    }
  });

  it.each(LANGUAGES)('renders the highlight cards and the contact box in %s', (language) => {
    const cards = renderToStaticMarkup(React.createElement(RulesHighlights, { copy: RULES_PAGE_COPY[language] }));
    expect(cards).toContain(RULES_PAGE_COPY[language].ageTitle);
    const contact = renderToStaticMarkup(
      React.createElement(LegalContactBox, { question: 'q', crossLinkHref: '/privacy-policy', crossLinkLabel: RULES_PAGE_COPY[language].privacyLink })
    );
    expect(contact).toContain('href="/privacy-policy"');
    expect(contact).toContain('desk@simdream.co.il');
  });
});

describe('privacy policy rendering', () => {
  it.each(LANGUAGES)('renders every section, its anchor and the table of contents in %s', (language) => {
    const html = privacyHtml(language);
    for (const section of PRIVACY[language].sections) {
      expect(html).toContain(`id="${section.id}"`);
      expect(html).toContain(`href="#${section.id}"`);
      // The number sits in its own left-to-right span, so an RTL page never reorders "13." around the title.
      expect(html).toContain(`<span dir="ltr" class="shrink-0">${section.number}.</span><span>${section.title.replace(/&/g, '&amp;')}</span>`);
    }
  });

  it.each(LANGUAGES)('renders the additions (checkout data, photos, cookies, version) in %s', (language) => {
    const html = privacyHtml(language);
    for (const id of ['checkout-data', 'photos-and-video', 'cookies', 'version']) expect(html).toContain(`id="${id}"`);
    expect(html).toContain('desk@simdream.co.il');
  });

  it.each(LANGUAGES)('renders %s without foreign-script letters', (language) => {
    const text = textOf(privacyHtml(language));
    for (const { pattern, name } of FORBIDDEN_SCRIPTS[language]) {
      expect({ language, name, found: pattern.test(text) }).toEqual({ language, name, found: false });
    }
  });

  it.each(LANGUAGES)('shows the document version in the %s header, in the script of its language', (language) => {
    const html = renderToStaticMarkup(React.createElement(PrivacyHeader, { copy: PRIVACY_PAGE_COPY[language] }));
    expect(html).toContain(`data-legal-version="${LEGAL_DOCUMENT_VERSION}"`);
    for (const { pattern, name } of FORBIDDEN_SCRIPTS[language]) {
      expect({ language, name, found: pattern.test(textOf(html)) }).toEqual({ language, name, found: false });
    }
  });
});

// ---------------------------------------------------------------------------
// Legal dynamic loaders
// ---------------------------------------------------------------------------

const INTL: readonly LegalIntlLanguage[] = ['en', 'ru', 'fr', 'ar', 'es', 'de'];

describe('Hebrew loaders (server-reachable)', () => {
  it('resolve to the Hebrew bodies', async () => {
    expect(await loadRulesCoreHe()).toBe(RULES_CORE.he);
    expect(await loadRulesExtraHe()).toBe(RULES_EXTRA.he);
    expect(await loadPrivacyHe()).toBe(PRIVACY.he);
  });

  it('share one promise per document, so React use() reads a stable thenable', () => {
    expect(loadRulesCoreHe()).toBe(loadRulesCoreHe());
    expect(loadRulesExtraHe()).toBe(loadRulesExtraHe());
    expect(loadPrivacyHe()).toBe(loadPrivacyHe());
  });
});

describe('client-only loaders (English, Russian, French, Arabic, Spanish, German)', () => {
  it.each(INTL)('resolve rules clauses 1 to 12 and appendix in %s', async (language) => {
    expect(await loadRulesCoreIntl(language)).toBe(RULES_CORE[language]);
    expect(loadRulesCoreIntl(language)).toBe(loadRulesCoreIntl(language));
  });

  it.each(INTL)('resolve the rules extras and the privacy policy in %s', async (language) => {
    expect(await loadRulesExtraIntl(language)).toBe(RULES_EXTRA[language]);
    expect(await loadPrivacyIntl(language)).toBe(PRIVACY[language]);
    expect(loadRulesExtraIntl(language)).toBe(loadRulesExtraIntl(language));
    expect(loadPrivacyIntl(language)).toBe(loadPrivacyIntl(language));
  });
});

describe('memoLoad', () => {
  it('forgets a failed load so the next call retries', async () => {
    let attempts = 0;
    const loader = () => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error('offline')) : Promise.resolve({ default: 'ok' });
    };
    await expect(memoLoad('test:retry', loader)).rejects.toThrow('offline');
    await expect(memoLoad('test:retry', loader)).resolves.toBe('ok');
    expect(attempts).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Legal versions & wording digests
// ---------------------------------------------------------------------------

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

/**
 * Wording guards. The legal text is versioned (the version is stored with every order's consent
 * record), so changing the wording without a new version would make the record lie. When one of
 * these digests fails: bump the matching constant in lib/legal/versions.ts, then paste the new digest.
 */
const LEGAL_DOCUMENT_DIGEST = '0ca1a87f35c9a803';
const CONSENT_DIGEST = '0ee4e3baab0cce66';

describe('legal versions', () => {
  it('pins the current version constants', () => {
    expect(LEGAL_DOCUMENT_VERSION).toBe('2026-12-13');
    expect(CONSENT_VERSION).toBe('2026-12-13.1');
  });

  it('uses a calendar date for the document version and date.revision for the consent version', () => {
    expect(LEGAL_DOCUMENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(LEGAL_DOCUMENT_VERSION))).toBe(false);
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
    expect(CONSENT_VERSION.startsWith(LEGAL_DOCUMENT_VERSION)).toBe(true);
  });

  it('fails when the rules or privacy wording changes without a new LEGAL_DOCUMENT_VERSION', () => {
    const current = digest({ core: RULES_CORE, extra: RULES_EXTRA, privacy: PRIVACY, headings: RULES_HEADINGS });
    expect({ version: LEGAL_DOCUMENT_VERSION, digest: current }).toEqual({ version: '2026-12-13', digest: LEGAL_DOCUMENT_DIGEST });
  });

  it('fails when the checkout consent wording changes without a new CONSENT_VERSION', () => {
    const mediaRelease = Object.fromEntries(
      Object.entries(RULES_EXTRA).map(([language, body]) => [language, body.sections.filter((section) => section.id !== 'refunds')])
    );
    const current = digest({ copy: CONSENT_COPY, mediaRelease });
    expect({ version: CONSENT_VERSION, digest: current }).toEqual({ version: '2026-12-13.1', digest: CONSENT_DIGEST });
  });
});
