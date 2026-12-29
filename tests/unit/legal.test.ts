import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivacyBodyHebrew } from '@/components/legal/privacy/PrivacyBodyHebrew';
import { PrivacyHeader, PrivacySections } from '@/components/legal/privacy/PrivacySections';
import { RulesBodyHebrew } from '@/components/legal/rules/RulesBodyHebrew';
import { RulesHeader, RulesHighlights, RulesNotice, RulesSections, RulesToc } from '@/components/legal/rules/RulesSections';
import { LegalContactBox } from '@/components/legal/shared/LegalPagePrimitives';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LEGAL_PATHS, RULES_EXTRA_SECTION_IDS, RULES_SECTIONS } from '@/lib/legal/anchors';
import { CONSENT_COPY, CONSENT_LINKS, GIFT_CONSENT_LINKS, splitConsentLabel } from '@/lib/legal/consent-copy';
import {
  loadPrivacyHe,
  loadRulesCoreHe,
  loadRulesExtraHe,
  resetHebrewLegalCacheForTests,
} from '@/lib/legal/loaders';
import { loadPrivacyIntl, loadRulesCoreIntl, loadRulesExtraIntl, memoLoad } from '@/lib/legal/loaders-intl';
import { PRIVACY_PAGE_COPY, RULES_PAGE_COPY } from '@/lib/legal/page-copy';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  EXTENDED_REFUND_WINDOW_MONTHS,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS,
} from '@/lib/legal/policy-constants';
import { RULES_HEADINGS } from '@/lib/legal/rules-headings';
import type { LegalIntlLanguage, LegalLanguage } from '@/lib/legal/types';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { buildSiteStructuredData } from '@/lib/seo/structured-data';
import {
  ALL_LANGUAGES as LANGUAGES,
  ARABIC_RE as ARABIC,
  FORBIDDEN_SCRIPTS,
  HEBREW_RE as HEBREW,
  stringLeaves,
} from './_support/i18n-helpers';
import { PRIVACY, RULES_CORE, RULES_EXTRA, allClauses } from './_support/legal-fixtures';
import { stubFetchRoutes } from './_support/fetch-stub';
import { CF_CONTEXT_SYMBOL as CF_SYMBOL, REPO_ROOT, withDiskAbsent } from './_support/source';

// ---------------------------------------------------------------------------
// Legal content: 2026.12.2 23-chapter Terms + Chapter 24 Crew Club (247 clauses)
// ---------------------------------------------------------------------------

const numbersOf = (body: { sections: ReadonlyArray<{ clauses: ReadonlyArray<{ number?: string }> }> }) =>
  body.sections.flatMap((section) => section.clauses.map((clause) => clause.number).filter((n): n is string => Boolean(n)));

const clauseText = (body: Parameters<typeof allClauses>[0], number: string) => {
  const clause = allClauses(body).find((candidate) => candidate.number === number);
  if (!clause) throw new Error(`clause ${number} missing`);
  return [clause.term, clause.text, ...(clause.items ?? [])].filter(Boolean).join(' ');
};

describe('rules: 2026.12.2 23-chapter Terms in all seven languages', () => {
  it('has 23 chapters and 242 clauses in Hebrew core, plus 5 Crew Club clauses = 247 total', () => {
    expect(RULES_CORE.he.sections).toHaveLength(23);
    expect(allClauses(RULES_CORE.he)).toHaveLength(242);
    expect(allClauses(RULES_EXTRA.he)).toHaveLength(5);
    expect(allClauses(RULES_CORE.he).length + allClauses(RULES_EXTRA.he).length).toBe(247);
  });

  it.each(LANGUAGES)('gives %s the exact same section ids, clause numbers, list sizes and actions as Hebrew', (language) => {
    const shape = (body: (typeof RULES_CORE)['he']) =>
      body.sections.map((section) => [
        section.id,
        section.clauses.map((clause) => [clause.number ?? '', clause.items?.length ?? 0, clause.action?.href ?? null]),
      ]);
    expect(shape(RULES_CORE[language])).toEqual(shape(RULES_CORE.he));
  });

  it.each(LANGUAGES)('pins 56 items in clause 5.1, 4 items in clause 6.3, 5 items in clause 15.9, and actions on 4.21 & 18.12 in %s', (language) => {
    const core = RULES_CORE[language];
    const c51 = allClauses(core).find((c) => c.number === '5.1');
    const c63 = allClauses(core).find((c) => c.number === '6.3');
    const c159 = allClauses(core).find((c) => c.number === '15.9');
    const c421 = allClauses(core).find((c) => c.number === '4.21');
    const c1812 = allClauses(core).find((c) => c.number === '18.12');

    expect(c51?.items).toHaveLength(56);
    expect(c63?.items).toHaveLength(4);
    expect(c159?.items).toHaveLength(5);
    expect(clauseText(core, '15.9')).toContain('1981');
    expect(clauseText(core, '15.9')).toContain('1965');
    expect(clauseText(core, '15.9')).toContain(FACILITY_INFO.contact.email);
    expect(c421?.action?.href).toBe(LEGAL_PATHS.refundForm);
    expect(c421?.action?.label.trim()).not.toBe('');
    expect(c1812?.action?.href).toBe(LEGAL_PATHS.privacyPolicy);
    expect(c1812?.action?.label.trim()).not.toBe('');
  });

  it('pins all statutory policy constants and verifies key figures in all seven languages', () => {
    expect(REFUND_WINDOW_DAYS).toBe(14);
    expect(REFUND_LEISURE_MIN_NON_REST_DAYS).toBe(7);
    expect(REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION).toBe(2);
    expect(CANCELLATION_FEE_PERCENT).toBe(5);
    expect(CANCELLATION_FEE_CAP_ILS).toBe(100);
    expect(EXTENDED_REFUND_WINDOW_MONTHS).toBe(4);
    expect(FREE_RESCHEDULE_NOTICE_HOURS).toBe(24);
    expect(RESCHEDULE_FEE_ILS).toBe(150);
    expect(SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS).toBe(2);
    expect(MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS).toBe(5);
    expect(SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS).toEqual({ 30: 450, 60: 690, 90: 890 });

    for (const language of LANGUAGES) {
      const core = RULES_CORE[language];
      expect(clauseText(core, '4.10'), language).toMatch(/5\s*%/);
      expect(clauseText(core, '4.10'), language).toContain('100');
      expect(clauseText(core, '4.12'), language).toContain('24');
      expect(clauseText(core, '4.13'), language).toContain('150');
      expect(clauseText(core, '4.21'), language).toContain(FACILITY_INFO.contact.email);
      expect(clauseText(core, '14.10'), language).toContain(FACILITY_INFO.contact.email);
      expect(clauseText(core, '1.1'), language).toContain(FACILITY_INFO.companyRegistrationNumber);
    }
  });
});

describe('rules: Chapter 24 (SimDream Crew Club & Wingman Referrals) in seven languages', () => {
  it('numbers Chapter 24 clauses 24.1 to 24.5 under the loyalty anchor', () => {
    expect(RULES_EXTRA_SECTION_IDS).toEqual(['loyalty']);
    for (const language of LANGUAGES) {
      expect(RULES_EXTRA[language].sections.map((section) => section.id)).toEqual(['loyalty']);
      expect(numbersOf(RULES_EXTRA[language])).toEqual(['24.1', '24.2', '24.3', '24.4', '24.5']);
    }
  });

  it.each(LANGUAGES)('matches English structure, links 24.1 to /crew-club, and preserves key figures in %s', (language) => {
    const shape = (body: (typeof RULES_EXTRA)['en']) =>
      body.sections.map((s) => ({
        id: s.id,
        clauses: s.clauses.map((c) => ({ number: c.number, items: c.items?.length ?? 0, action: c.action?.href ?? null, added: c.added ?? false })),
      }));
    expect(shape(RULES_EXTRA[language])).toEqual(shape(RULES_EXTRA.en));

    const c1 = allClauses(RULES_EXTRA[language]).find((candidate) => candidate.number === '24.1');
    expect(c1?.action?.href).toBe('/crew-club');
    expect(c1?.action?.label.trim()).not.toBe('');
    for (const [num, tokens] of [
      ['24.1', ['24', '90']],
      ['24.2', ['16.2', '16.9']],
      ['24.3', ['25', '30', '50', '200', '300', '450', '800', language === 'ru' ? '2 500' : '2,500']],
      ['24.4', ['50', '60', '24', '100', '10']],
      ['24.5', ['/rules#loyalty', '/crew-club', '24']],
    ] as const) {
      const text = clauseText(RULES_EXTRA[language], num);
      for (const token of tokens) expect(text).toContain(token);
    }
  });
});

describe('headings, anchors, page copy & checkout consent (zero media bundling)', () => {
  it('has a non-empty heading for every 24 rules chapters in every language', () => {
    expect(RULES_SECTIONS).toHaveLength(24);
    expect(RULES_SECTIONS.map((section) => section.number)).toEqual(
      Array.from({ length: 24 }, (_, i) => String(i + 1))
    );
    for (const language of LANGUAGES) {
      expect(Object.keys(RULES_HEADINGS[language]).sort()).toEqual(RULES_SECTIONS.map((section) => section.id).sort());
      expect(Object.values(RULES_HEADINGS[language]).filter((heading) => heading.trim() === '')).toEqual([]);
    }
  });

  it('renders every anchor the rest of the site links to', () => {
    const rendered = new Set([
      ...RULES_CORE.he.sections.map((section) => section.id),
      ...RULES_EXTRA.he.sections.map((section) => section.id),
    ]);
    expect([...rendered].sort()).toEqual(RULES_SECTIONS.map((section) => section.id).sort());
    for (const anchorPath of [
      LEGAL_PATHS.refunds,
      LEGAL_PATHS.intellectualProperty,
      LEGAL_PATHS.mediaRelease,
      LEGAL_PATHS.consent,
      LEGAL_PATHS.loyalty,
    ]) {
      expect(rendered.has(anchorPath.split('#')[1])).toBe(true);
    }
    expect(LEGAL_PATHS.refunds).toBe('/rules#changes');
  });

  it('lists official domains www.simdream.co.il & gift.simdream.co.il (no simdream.aero) and Clause 23.5 notice', () => {
    for (const language of LANGUAGES) {
      expect(RULES_PAGE_COPY[language].address, language).toContain('www.simdream.co.il');
      expect(RULES_PAGE_COPY[language].address, language).toContain('gift.simdream.co.il');
      expect(RULES_PAGE_COPY[language].address, language).not.toContain('simdream.aero');
    }
    expect(RULES_PAGE_COPY.he.translationNotice).toBeNull();
    for (const language of ['en', 'ru', 'fr', 'ar', 'es', 'de'] as const) {
      const notice = RULES_PAGE_COPY[language].translationNotice;
      expect(notice, language).toBeTruthy();
      expect(notice, language).toContain('23.5');
      expect(renderToStaticMarkup(React.createElement(RulesNotice, { text: notice! }))).toContain('role="note"');
    }
  });

  it('never bundles {media} into checkout consent and splits the 3 mandatory tokens across all 7 languages', () => {
    expect(Object.keys(CONSENT_LINKS).sort()).toEqual(['privacy', 'refunds', 'rules']);
    expect(CONSENT_LINKS.refunds).toBe('/rules#changes');
    expect(GIFT_CONSENT_LINKS.refunds).toBe('/rules#vouchers');
    for (const language of LANGUAGES) {
      const copy = CONSENT_COPY[language].rules;
      expect(copy.label, language).not.toContain('{media}');
      const keys = splitConsentLabel(copy)
        .filter((part): part is { type: 'link'; key: 'rules' | 'refunds' | 'privacy'; text: string } => part.type === 'link')
        .map((part) => part.key);
      expect(keys, language).toEqual(['rules', 'refunds', 'privacy']);
      expect(copy.summary, language).toContain('15.4');
      expect(copy.summary, language).toContain('4.21');
      expect(copy.summary, language).toContain('055-507-1307');

      const gift = CONSENT_COPY[language].gift;
      expect(gift.label, `gift.${language}`).not.toContain('{media}');
      const giftKeys = splitConsentLabel(gift)
        .filter((part): part is { type: 'link'; key: 'rules' | 'refunds' | 'privacy'; text: string } => part.type === 'link')
        .map((part) => part.key);
      expect(giftKeys, `gift.${language}`).toEqual(['rules', 'refunds', 'privacy']);
      for (const token of ['4.2', '4.4', '6', '2', '5', '15.4', '4.21', '055-507-1307']) {
        expect(gift.summary, `gift.${language} missing ${token}`).toContain(token);
      }

      const media = CONSENT_COPY[language].mediaRelease;
      expect(media.optionalBadge.trim(), `media.${language}`).not.toBe('');
      expect(media.label.trim(), `media.${language}`).not.toBe('');
      for (const field of ['summary', 'expand', 'collapse', 'fullTextTitle', 'linkChapter15'] as const) {
        expect(media[field].trim(), `media.${language}.${field}`).not.toBe('');
      }
      expect(media.clauses, `media.${language}`).toHaveLength(5);
      expect(media.clauses.join(' '), `media.${language}`).toContain('15.7');
      expect(media.clauses.join(' '), `media.${language}`).toContain(FACILITY_INFO.contact.email);
    }
  });
});

describe('privacy policy', () => {
  const SECTION_IDS = [
    'general', 'information-and-consent', 'purposes', 'third-parties', 'your-rights', 'security',
    'checkout-data', 'photos-and-video', 'cookies', 'version',
  ];

  it.each(LANGUAGES)('matches English structure, disclosures, data points, cookies and version in %s', (language) => {
    const sections = PRIVACY[language].sections;
    expect(sections.map((s) => s.id)).toEqual(SECTION_IDS);
    expect(sections.map((s) => s.number)).toEqual(SECTION_IDS.map((_, i) => String(i + 1)));
    expect(sections.slice(0, 6).every((s) => !s.added)).toBe(true);
    expect(sections.slice(6).every((s) => s.added)).toBe(true);

    const shape = (body: (typeof PRIVACY)['en']) =>
      body.sections.map((s) => ({ id: s.id, clauses: s.clauses.map((c) => ({ term: Boolean(c.term), items: c.items?.length ?? 0, added: c.added ?? false })) }));
    expect(shape(PRIVACY[language])).toEqual(shape(PRIVACY.en));

    const section = (id: string) => sections.find((s) => s.id === id);
    const all = stringLeaves(section('third-parties')).map(([, text]) => text).join(' ');
    expect(all).toContain('Wix.com');
    expect(all).toContain('Google / Meta');
    expect(stringLeaves(section('your-rights')).map(([, text]) => text).join(' ')).toContain(FACILITY_INFO.contact.email);

    const checkout = section('checkout-data');
    expect(checkout?.clauses).toHaveLength(5);
    expect(checkout?.clauses[2].text).toContain('21.6');
    expect(checkout?.clauses[2].text).toContain('15.3');
    expect(checkout?.clauses[2].text).not.toMatch(/media release/i);
    expect(checkout?.clauses[4].term).toBeTruthy();
    expect(checkout?.clauses[4].text).toContain('Wix Stores');
    if (language !== 'he' && language !== 'en') expect(checkout?.clauses[4].needsLegalReview).toBe(true);
    const photos = section('photos-and-video');
    for (const ref of ['15.1', '15.6', '15.7']) expect(photos?.clauses[0].text).toContain(ref);
    expect(photos?.clauses[0].text).not.toMatch(/\b(?:6\.4|7\.8|14\.2)\b/);
    const cookies = section('cookies');
    expect(cookies?.clauses).toHaveLength(3);
    expect(cookies?.clauses[2].needsLegalReview).toBe(true);
    expect(section('version')?.clauses).toHaveLength(2);
  });
});

describe('script purity, zero Wix leaks, zero Eastern Arabic-Indic digits & zero soft hyphens', () => {
  type Document = [name: string, body: unknown, language: (typeof LANGUAGES)[number]];
  const documents: Document[] = [
    ...LANGUAGES.map((language): Document => [`rules-core.${language}`, RULES_CORE[language], language]),
    ...LANGUAGES.map((language): Document => [`rules-extra.${language}`, RULES_EXTRA[language], language]),
    ...LANGUAGES.map((language): Document => [`privacy.${language}`, PRIVACY[language], language]),
    ...LANGUAGES.map((language): Document => [`consent.${language}`, CONSENT_COPY[language], language]),
    ...LANGUAGES.map((language): Document => [`headings.${language}`, RULES_HEADINGS[language], language]),
  ];

  it.each(documents)('%s uses only its own script and clean digits/punctuation', (name, body, language) => {
    const leaves = stringLeaves(body);
    const violations = leaves.flatMap(([leafPath, text]) => [
      ...FORBIDDEN_SCRIPTS[language].filter(({ pattern }) => pattern.test(text)).map(({ name: s }) => `${leafPath}: ${s}`),
      ...(/[\u0660-\u0669]/.test(text) ? [`${leafPath}: Eastern Arabic-Indic digit`] : []),
      ...(/\u00AD/.test(text) ? [`${leafPath}: soft hyphen`] : []),
      ...(!name.startsWith('privacy.') && /\bwix\b/i.test(text) ? [`${leafPath}: Wix leak`] : []),
    ]);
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

const memoHtml = <K,>(render: (key: K) => string) => {
  const cache = new Map<K, string>();
  return (key: K) => {
    let html = cache.get(key);
    if (html === undefined) cache.set(key, (html = render(key)));
    return html;
  };
};

const rulesHtml = memoHtml<LegalLanguage>((language) =>
  renderToStaticMarkup(
    React.createElement(RulesSections, {
      language, core: RULES_CORE[language], coreLanguage: language, extra: RULES_EXTRA[language], headings: RULES_HEADINGS[language],
    })
  )
);
const privacyHtml = memoHtml<LegalLanguage>((language) =>
  renderToStaticMarkup(
    React.createElement(PrivacySections, { language, body: PRIVACY[language], tocLabel: PRIVACY_PAGE_COPY[language].tocLabel })
  )
);
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ');
const expectNoForeignScripts = (text: string, language: LegalLanguage) => {
  for (const { pattern, name } of FORBIDDEN_SCRIPTS[language]) {
    expect({ language, name, found: pattern.test(text) }).toEqual({ language, name, found: false });
  }
};

describe('rules page rendering', () => {
  const KEY_CLAUSE_IDS = [
    'clause-1-1', 'clause-4-3', 'clause-4-4-1', 'clause-4-4-2', 'clause-4-4-6',
    'clause-4-10', 'clause-4-21', 'clause-5-1', 'clause-6-3', 'clause-6-15',
    'clause-15-4', 'clause-15-9', 'clause-16-2', 'clause-18-12', 'clause-23-5', 'clause-24-1', 'clause-24-5',
  ];

  it.each(LANGUAGES)('renders all 24 chapters, anchors, actions, localized copy, and clean scripts in %s', (language) => {
    const html = rulesHtml(language);
    for (const { id } of RULES_SECTIONS) expect(html).toContain(`id="${id}"`);
    for (const clauseId of KEY_CLAUSE_IDS) expect(html).toContain(`id="${clauseId}"`);
    for (const token of ['href="/refund"', 'href="/privacy-policy"', 'href="/crew-club"', RULES_EXTRA[language].sections[0].clauses[0].action!.label, 'data-button-variant="outline"']) {
      expect(html).toContain(token);
    }
    expect(html, language).not.toContain('lang="en" dir="ltr"');
    expect(html, language).toContain(RULES_CORE[language].sections[0].clauses[0].term!);

    const tocHtml = renderToStaticMarkup(React.createElement(RulesToc, { label: RULES_PAGE_COPY[language].tocLabel, headings: RULES_HEADINGS[language] }));
    for (const { id } of RULES_SECTIONS) expect(tocHtml).toContain(`href="#${id}"`);
    expect(tocHtml).toContain(`aria-label="${RULES_PAGE_COPY[language].tocLabel}"`);
    expectNoForeignScripts(textOf(html + tocHtml), language);
  });

  it.each(LANGUAGES)('renders header version/script purity, highlight cards, and contact box in %s', (language) => {
    const copy = RULES_PAGE_COPY[language];
    const header = renderToStaticMarkup(React.createElement(RulesHeader, { copy }));
    expect(header).toContain(`data-legal-version="${LEGAL_DOCUMENT_VERSION}"`);
    expect(header).toContain(copy.title.replace(/&/g, '&amp;'));
    expect(header).toContain(copy.versionLabel);
    const headerText = textOf(header);
    expectNoForeignScripts(headerText, language);
    expect(HEBREW.test(headerText)).toBe(language === 'he');
    expect(headerText).toContain('516651031');

    expect(renderToStaticMarkup(React.createElement(RulesHighlights, { copy }))).toContain(copy.ageTitle);
    const contact = renderToStaticMarkup(
      React.createElement(LegalContactBox, { question: 'q', crossLinkHref: '/privacy-policy', crossLinkLabel: copy.privacyLink })
    );
    expect(contact).toContain('href="/privacy-policy"');
    expect(contact).toContain('desk@simdream.co.il');
  });

  it('keeps default TOC scripts, RTL LTR-clause numbers, and English page titles', () => {
    expect(renderToStaticMarkup(React.createElement(RulesToc, { label: 'x' }))).toMatch(HEBREW);
    const arabicToc = renderToStaticMarkup(React.createElement(RulesToc, { label: 'x', headings: RULES_HEADINGS.ar }));
    expect(arabicToc).toMatch(ARABIC);
    expect(arabicToc).not.toMatch(HEBREW);
    expect(rulesHtml('ar')).toContain('<span dir="ltr" class="inline-block font-mono font-semibold text-sky-400">24.1</span>');
    expect(RULES_PAGE_COPY.en.title).toMatch(/^Facility Rules, Terms & Conditions/);
    expect(PRIVACY_PAGE_COPY.en.title).toMatch(/^Privacy & Cookie Policy/);
  });
});

describe('privacy policy rendering', () => {
  it.each(LANGUAGES)('renders sections, anchors, TOC, additions, email, and clean scripts in %s', (language) => {
    const html = privacyHtml(language);
    for (const section of PRIVACY[language].sections) {
      expect(html).toContain(`id="${section.id}"`);
      expect(html).toContain(`href="#${section.id}"`);
      expect(html).toContain(`<span dir="ltr" class="shrink-0">${section.number}.</span><span>${section.title.replace(/&/g, '&amp;')}</span>`);
    }
    for (const id of ['checkout-data', 'photos-and-video', 'cookies', 'version']) expect(html).toContain(`id="${id}"`);
    expect(html).toContain('desk@simdream.co.il');
    expectNoForeignScripts(textOf(html), language);
  });

  it.each(LANGUAGES)('shows the document version in the %s header, in the script of its language', (language) => {
    const html = renderToStaticMarkup(React.createElement(PrivacyHeader, { copy: PRIVACY_PAGE_COPY[language] }));
    expect(html).toContain(`data-legal-version="${LEGAL_DOCUMENT_VERSION}"`);
    expectNoForeignScripts(textOf(html), language);
  });
});

// ---------------------------------------------------------------------------
// Legal dynamic loaders
// ---------------------------------------------------------------------------

const INTL: readonly LegalIntlLanguage[] = ['en', 'ru', 'fr', 'ar', 'es', 'de'];

describe('Hebrew loaders (server-reachable static JSON)', () => {
  afterEach(() => {
    resetHebrewLegalCacheForTests();
    vi.restoreAllMocks();
  });

  it('resolve to the Hebrew bodies, cache plain values in-isolate, and SSR complete Hebrew HTML on first paint', async () => {
    resetHebrewLegalCacheForTests();
    const [core, extra, privacy] = await Promise.all([loadRulesCoreHe(), loadRulesExtraHe(), loadPrivacyHe()]);
    expect(core).toEqual(RULES_CORE.he);
    expect(extra).toEqual(RULES_EXTRA.he);
    expect(privacy).toEqual(PRIVACY.he);

    expect(await loadRulesCoreHe()).toBe(core);
    expect(await loadRulesExtraHe()).toBe(extra);
    expect(await loadPrivacyHe()).toBe(privacy);

    const rulesHtml = renderToStaticMarkup(await RulesBodyHebrew());
    expect(rulesHtml).toContain('id="definitions"');
    expect(rulesHtml).toContain('id="loyalty"');
    expect(rulesHtml).toContain('24.1');

    const privacyHtml = renderToStaticMarkup(await PrivacyBodyHebrew());
    expect(privacyHtml).toContain('id="general"');
    expect(privacyHtml).toContain(FACILITY_INFO.contact.email);
  });
});

describe('client-only loaders (English, Russian, French, Arabic, Spanish, German)', () => {
  it.each(INTL)('resolve rules chapters 1 to 23 in %s', async (language) => {
    expect(await loadRulesCoreIntl(language)).toBe(RULES_CORE[language]);
    expect(loadRulesCoreIntl(language)).toBe(loadRulesCoreIntl(language));
  });

  it.each(INTL)('resolve chapter 24 extras and the privacy policy in %s', async (language) => {
    expect(await loadRulesExtraIntl(language)).toBe(RULES_EXTRA[language]);
    expect(await loadPrivacyIntl(language)).toBe(PRIVACY[language]);
    expect(loadRulesExtraIntl(language)).toBe(loadRulesExtraIntl(language));
    expect(loadPrivacyIntl(language)).toBe(loadPrivacyIntl(language));
  });
});

describe('Hebrew loaders disk-absent Cloudflare ASSETS failover', () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('falls back to Cloudflare ASSETS when local public/ disk is absent and throws when all sources fail', async () => {
    await withDiskAbsent(async () => {
      const diskless = await import('@/lib/legal/loaders');
      diskless.resetHebrewLegalCacheForTests();

      const assetsFetch = vi.fn(async (url: string) => {
        if (url === 'https://assets.local/data/legal/rules-core.he.json') return Response.json(RULES_CORE.he);
        if (url === 'https://assets.local/data/legal/rules-extra.he.json') return Response.json(RULES_EXTRA.he);
        if (url === 'https://assets.local/data/legal/privacy.he.json') return Response.json(PRIVACY.he);
        return new Response('not found', { status: 404 });
      });
      (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
      const httpFetch = stubFetchRoutes([]);
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await diskless.loadRulesCoreHe()).toEqual(RULES_CORE.he);
      expect(await diskless.loadRulesExtraHe()).toEqual(RULES_EXTRA.he);
      expect(await diskless.loadPrivacyHe()).toEqual(PRIVACY.he);
      expect(httpFetch.spy).not.toHaveBeenCalled();

      diskless.resetHebrewLegalCacheForTests();
      delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
      await expect(diskless.loadPrivacyHe()).rejects.toThrow('[legal-he] Failed to load static JSON');
    });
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
const LEGAL_DOCUMENT_DIGEST = 'e5fe091dc3a00b16';
const CONSENT_DIGEST = 'ccf9df457ef3bbaf';

describe('legal versions', () => {
  it('pins the current version constants and full corporate registration in Section 1 across all 7 privacy policies', () => {
    expect(LEGAL_DOCUMENT_VERSION).toBe('2026-12-29.1');
    expect(CONSENT_VERSION).toBe('2026-12-27.1');
    expect(clauseText(RULES_CORE.he, '1.1')).toContain(FACILITY_INFO.legalNameHe);
    for (const language of LANGUAGES) {
      const s1 = PRIVACY[language].sections[0]?.clauses[0]?.text ?? '';
      expect(s1, `privacy.${language} company number`).toContain(FACILITY_INFO.companyRegistrationNumber);
      expect(s1, `privacy.${language} legal name`).toContain(
        language === 'he' ? FACILITY_INFO.legalNameHe : FACILITY_INFO.legalNameEn
      );
    }
  });

  it('uses a calendar date (with optional .revision) for the document version and date.revision for the consent version', () => {
    expect(LEGAL_DOCUMENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}(?:\.\d+)?$/);
    const legalDate = LEGAL_DOCUMENT_VERSION.split('.')[0];
    expect(Number.isNaN(Date.parse(legalDate))).toBe(false);
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
    const consentDate = CONSENT_VERSION.split('.')[0];
    expect(Number.isNaN(Date.parse(consentDate))).toBe(false);
    expect(consentDate <= legalDate).toBe(true);
  });

  it('fails when the rules or privacy wording changes without a new LEGAL_DOCUMENT_VERSION', () => {
    const current = digest({ core: RULES_CORE, extra: RULES_EXTRA, privacy: PRIVACY, headings: RULES_HEADINGS });
    expect({ version: LEGAL_DOCUMENT_VERSION, digest: current }).toEqual({ version: '2026-12-29.1', digest: LEGAL_DOCUMENT_DIGEST });
  });

  it('distinguishes single-session recreational flights from PRO training in Clause 8.9 across all 7 locales', () => {
    for (const language of LANGUAGES) {
      const c89 = clauseText(RULES_CORE[language], '8.9');
      for (const token of ['PRO', 'IFR', 'IOS', 'MCC', 'V1']) {
        expect(c89, `rules.${language} 8.9 ${token}`).toContain(token);
      }
    }
  });

  it('publishes an RFC 9116 security.txt pointing to the designated IP/abuse contact and Chapter 14 policy', () => {
    const body = readFileSync(path.join(REPO_ROOT, 'public/.well-known/security.txt'), 'utf8');
    expect(body).toContain(`Contact: mailto:${FACILITY_INFO.contact.email}`);
    expect(body).toContain(`Canonical: ${FACILITY_INFO.primaryDomain}/.well-known/security.txt`);
    expect(body).toContain(`Policy: ${FACILITY_INFO.primaryDomain}/rules#intellectual-property`);
    expect(body).toContain('Preferred-Languages: he, en');
    const expiresMatch = /^Expires:\s*(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)$/m.exec(body);
    expect(expiresMatch).not.toBeNull();
    expect(Date.parse(expiresMatch![1]!)).toBeGreaterThan(Date.now());
  });

  it('publishes a proprietary LICENSE with corporate copyright and contact email, plus Hebrew /rules JSON-LD usageInfo', () => {
    const license = readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8');
    expect(license).toContain('Copyright (c) 2026');
    expect(license).toContain('All rights reserved');
    expect(license).toContain('proprietary');
    expect(license).toContain(FACILITY_INFO.legalNameEn);
    expect(license).toContain(FACILITY_INFO.contact.email);

    const heGraph = buildSiteStructuredData(FACILITY_INFO.primaryDomain, 'he')['@graph'];
    const website = heGraph.find((node) => node['@type'] === 'WebSite') as { usageInfo?: string; copyrightNotice?: string } | undefined;
    expect(website?.usageInfo).toBe(`${FACILITY_INFO.primaryDomain}/rules`);
    expect(website?.copyrightNotice).toContain(FACILITY_INFO.companyRegistrationNumber);

    for (const language of LANGUAGES) {
      const graph = buildSiteStructuredData(FACILITY_INFO.primaryDomain, language)['@graph'];
      const siteNode = graph.find((node) => node['@type'] === 'WebSite') as { copyrightNotice?: string } | undefined;
      expect(siteNode?.copyrightNotice, `WebSite.copyrightNotice.${language}`).toContain(FACILITY_INFO.companyRegistrationNumber);
    }

    const llms = readFileSync(path.join(REPO_ROOT, 'public/llms.txt'), 'utf8');
    expect(llms).toContain('Proprietary Intellectual Property Notice');
    expect(llms).toContain('5768-2007');
    expect(llms).toContain('5759-1999');
    expect(llms).toContain(`${FACILITY_INFO.primaryDomain}/rules#intellectual-property`);
  });

  it('includes explicit IP assets (routes, 80-day tours, CRM), statutory citations (2007/1999), and contact email in Chapter 14 across all 7 locales', () => {
    for (const language of LANGUAGES) {
      const c141 = clauseText(RULES_CORE[language], '14.1');
      const c1410 = clauseText(RULES_CORE[language], '14.10');
      expect(c141, `rules.${language} 14.1 80-day`).toContain('80');
      expect(c141, `rules.${language} 14.1 CRM`).toContain('CRM');
      expect(c1410, `rules.${language} 14.10 Copyright Law 2007`).toContain('2007');
      expect(c1410, `rules.${language} 14.10 Commercial Torts 1999`).toContain('1999');
      expect(c1410, `rules.${language} 14.10 contact`).toContain(FACILITY_INFO.contact.email);
    }
  });

  it('wires the understated ProprietaryIpNotice onto all 5 high-value catalog views', () => {
    for (const relPath of [
      'components/experiences/ExperiencesView.tsx',
      'components/subscriptions/SubscriptionsView.tsx',
      'components/ground-school/GroundSchoolView.tsx',
      'components/workshops/WorkshopsView.tsx',
      'components/vouchers/GiftVouchersView.tsx',
    ]) {
      const source = readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
      expect(source, `${relPath} missing ProprietaryIpNotice`).toContain('<ProprietaryIpNotice');
    }
  });

  it('fails when the checkout consent or media/consent chapters change without a new CONSENT_VERSION', () => {
    const consentChapters = Object.fromEntries(
      Object.entries(RULES_CORE).map(([language, body]) => [
        language,
        body.sections.filter((section) => section.id === 'media-release' || section.id === 'consent'),
      ])
    );
    const current = digest({ copy: CONSENT_COPY, consentChapters });
    expect({ version: CONSENT_VERSION, digest: current }).toEqual({ version: '2026-12-27.1', digest: CONSENT_DIGEST });
  });
});
