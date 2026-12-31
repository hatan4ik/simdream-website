import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import {
  FACILITY_INFO,
  ROUTE_ORIGIN_PRESETS,
  formatFacilityStatusHeadline,
  formatFacilityStatusSubline,
  getLiveFacilityStatus,
  type LiveFacilityStatus,
} from '@/lib/config/facility-info';
import { CONTACT_COPY } from '@/components/contact/contact-copy';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { CALENDAR_LOCALES, formatCalendarDate, formatCalendarDayNumber } from '@/lib/i18n/calendar-presentation';
import { ACCESSIBILITY_COPY } from '@/lib/legal/accessibility-copy';
import { ACCESSIBILITY_FOOTER_LABEL } from '@/lib/legal/accessibility-label';
import { CHECKOUT_OPS_REMINDER } from '@/lib/trust/micro-trust-copy';
import { GIFT_CERT_EMAIL_COPY, resolveGiftCertEmailCopy } from '@/lib/wix/gift-certificate-email-copy';
import { buildSiteStructuredData } from '@/lib/seo/structured-data';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { ABOUT_COPY } from '@/components/about/about-copy';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { HOME_READOUTS_COPY } from '@/components/home/home-readouts-copy';
import { HOME_READOUTS_NAMESPACE_COPY_HE } from '@/components/home/home-readouts-he';
import { PRO_COPY } from '@/components/pro/pro-copy';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import { SEO_COPY_DE } from '@/lib/seo/locales/de';
import { PAGE_SEO_DEFINITIONS } from '@/lib/seo/seo-config';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import { STOREFRONT_ADDON_COPY, STOREFRONT_CALENDAR_COPY } from '@/components/scheduler/storefront-copy';
import { PRESET_LOCALIZATIONS, getPresetLabel, getPresetSteps } from '@/lib/contact/preset-localizations';
import { ADVENTURES, EXPERIENCE_ROUTES_COPY, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { CHECKOUT_EXTRAS_COPY } from '@/lib/booking/client/extras-copy';
import { SUBSCRIPTION_PASSES, SUBSCRIPTION_SECTION_COPY } from '@/lib/data/subscription-passes';
import { hydrateBookingSchedulerCopy } from '@/lib/i18n/booking-scheduler-meta';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { COPY_NAMESPACES, resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import { SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { formatGroundSchoolTuition } from '@/components/ground-school/format-tuition';
import {
  GROUND_SCHOOL_ACADEMIC_HOURS,
  GROUND_SCHOOL_CURRICULA,
  GROUND_SCHOOL_FAA_REFERENCES,
  GROUND_SCHOOL_LESSONS,
  GROUND_SCHOOL_ORAL_PREP,
  GROUND_SCHOOL_READING_ASSIGNMENTS,
  GROUND_SCHOOL_READING_PLANS,
} from '@/lib/ground-school';
import { GROUND_SCHOOL_COPY } from '@/lib/ground-school/copy';
import { PAGE_FAQS_COPY } from '@/lib/seo/page-faqs';
import { WORKSHOP_TIERS } from '@/lib/workshops/tiers';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import {
  LANGUAGES,
  MISSION_ADDONS_TRANSLATIONS,
  PROMO_45_TRANSLATIONS,
  translations,
  type Language,
} from '@/lib/i18n/translations';
import {
  ALL_LANGUAGES as CODES,
  ARABIC_RE as ARABIC,
  EASTERN_ARABIC_DIGITS_RE as EASTERN_ARABIC_DIGITS,
  FORBIDDEN_SCRIPTS,
  HEBREW_RE as HEBREW,
  UNHYPHENATED_HEBREW_PREFIX_RE,
  WIX_WORD_RE as WIX_WORD,
  getLocalizedAddons,
  getLocalizedPackages,
  shapeOf,
  stringLeaves,
} from './_support/i18n-helpers';
import { REPO_ROOT, literalTexts, location, parseSource, sourceFiles, walk } from './_support/source';

const allCopy = (lang: Language): Array<[string, string]> => [
  ...stringLeaves(translations[lang], 'translations'),
  ...stringLeaves(getLocalizedPackages(lang), 'packages'),
  ...stringLeaves(getLocalizedAddons(lang), 'addons'),
];

const PLACEHOLDER = /\{\{\s*[\w.]+\s*\}\}|\{[\w.]+\}|%[sd]|\$\{[\w.]+\}/g;
const placeholders = (text: string) => (text.match(PLACEHOLDER) ?? []).sort();

describe('translations dictionary', () => {
  it('ships exactly the seven supported languages, with Hebrew and Arabic right-to-left', () => {
    expect(Object.keys(translations).sort()).toEqual([...CODES].sort());
    expect(Object.fromEntries(LANGUAGES.map((l) => [l.code, l.dir]))).toEqual({
      en: 'ltr', he: 'rtl', ru: 'ltr', fr: 'ltr', ar: 'rtl', es: 'ltr', de: 'ltr',
    });
  });

  it('recognises the interpolation placeholder styles it audits', () => {
    expect(placeholders('Hi {name}, {{ count }} seats, %s and ${total}')).toEqual(['${total}', '%s', '{name}', '{{ count }}'].sort());
  });

  it.each(CODES.filter((c) => c !== 'en'))('matches English key tree and interpolation placeholders for %s', (code) => {
    expect(shapeOf(translations[code])).toEqual(shapeOf(translations.en));
    const english = new Map(stringLeaves(translations.en));
    const mismatched = stringLeaves(translations[code]).filter(
      ([p, text]) => JSON.stringify(placeholders(text)) !== JSON.stringify(placeholders(english.get(p) ?? ''))
    );
    expect(mismatched).toEqual([]);
  });

  it.each(CODES)('validates non-empty copy, script purity, registration number, and catalog parity for %s', (code) => {
    const leaves = allCopy(code);
    expect(leaves.length).toBeGreaterThan(500);
    expect(leaves.filter(([, text]) => text.trim() === '').map(([p]) => p)).toEqual([]);

    expect(leaves.filter(([, text]) => text.includes('515' + '865242'))).toEqual([]);

    if (code !== 'he') expect(leaves.filter(([, text]) => HEBREW.test(text))).toEqual([]);
    if (code !== 'ar') expect(leaves.filter(([, text]) => ARABIC.test(text))).toEqual([]);

    const packages = getLocalizedPackages(code);
    const addons = getLocalizedAddons(code);
    const strip = <T extends { priceIls: number; durationMinutes: number; id: string }>(items: T[]) =>
      items.map(({ id, priceIls, durationMinutes }) => ({ id, priceIls, durationMinutes }));
    expect(strip(packages)).toEqual(strip(SIMULATOR_PACKAGES));
    expect(strip(addons)).toEqual(strip(FLIGHT_ADDONS));
    expect(packages.filter((p) => !p.title.trim() || !p.description.trim() || p.features.length === 0)).toEqual([]);
    expect(addons.filter((a) => !a.name.trim() || !a.description.trim())).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Static source scans (AGENTS.md section 5)
// ---------------------------------------------------------------------------

const LAYOUT_WORDS = new Set([
  'rtl', 'ltr', 'left', 'right', 'start', 'end', 'flex', 'grid', 'block', 'hidden', 'inline', 'absolute',
  'relative', 'fixed', 'sticky', 'italic', 'underline', 'uppercase', 'lowercase', 'truncate', 'border',
  'rounded', 'shadow', 'transition', 'transform', 'auto', 'none', 'center', 'contents',
]);
const isLayoutToken = (t: string) => /^[a-z0-9!:/[\]._%#()-]+$/.test(t) && (/[-:[]/.test(t) || LAYOUT_WORDS.has(t));
const isDisplayText = (text: string) => text.trim().split(/\s+/).some((t) => t !== '' && !isLayoutToken(t));

function isRtlFlag(node: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(node)) return isRtlFlag(node.expression);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) return isRtlFlag(node.operand);
  return ts.isIdentifier(node) ? node.text === 'isRTL' : ts.isPropertyAccessExpression(node) && node.name.text === 'isRTL';
}

function readsLanguageKey(node: ts.Node): boolean {
  let found = false;
  walk(node, (child) => {
    if (ts.isPropertyAccessExpression(child) && (CODES as string[]).includes(child.name.text)) found = true;
    if (ts.isElementAccessExpression(child) && ts.isStringLiteral(child.argumentExpression) && (CODES as string[]).includes(child.argumentExpression.text)) {
      found = true;
    }
  });
  return found;
}

function isRtlTextTernaries(source: ts.SourceFile): string[] {
  const found: string[] = [];
  walk(source, (node) => {
    if (ts.isConditionalExpression(node) && isRtlFlag(node.condition)) {
      const texts = [...literalTexts(node.whenTrue), ...literalTexts(node.whenFalse)];
      if (texts.some(isDisplayText) || readsLanguageKey(node.whenTrue) || readsLanguageKey(node.whenFalse)) {
        found.push(`${location(node)} ${node.getText().replace(/\s+/g, ' ').slice(0, 80)}`);
      }
    }
  });
  return found;
}

function countRtlTernaries(source: ts.SourceFile): number {
  let count = 0;
  walk(source, (node) => { if (ts.isConditionalExpression(node) && isRtlFlag(node.condition)) count += 1; });
  return count;
}

interface LanguageCopy { language: Language; node: ts.Node }

function languageKeyedCopy(source: ts.SourceFile): LanguageCopy[] {
  const copy: LanguageCopy[] = [];
  const isLang = (v: string): v is Language => (CODES as string[]).includes(v);
  walk(source, (node) => {
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && isLang(node.name.text)) {
      copy.push({ language: node.name.text, node: node.initializer });
    }
    if (ts.isConditionalExpression(node)) {
      let cond: ts.Expression = node.condition;
      while (ts.isParenthesizedExpression(cond)) cond = cond.expression;
      if (
        ts.isBinaryExpression(cond) && cond.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
        ts.isIdentifier(cond.left) && cond.left.text === 'language' && ts.isStringLiteral(cond.right) && isLang(cond.right.text)
      ) {
        copy.push({ language: cond.right.text, node: node.whenTrue });
      }
    }
  });
  return copy;
}

const crossScriptViolations = (copy: LanguageCopy[]): string[] =>
  copy.flatMap(({ language, node }) =>
    literalTexts(node).flatMap((text) =>
      FORBIDDEN_SCRIPTS[language]
        .filter(({ pattern }) => pattern.test(text))
        .map(({ name }) => `${location(node)} [${language}] contains ${name}: ${text.trim().slice(0, 60)}`)
    )
  );

describe('static source scans', () => {
  const uiSources = sourceFiles('app', 'components').map((f) => parseSource(f));
  const copySources = sourceFiles('app', 'components', 'lib').map((f) => parseSource(f));
  const synthetic = (text: string) => parseSource('synthetic.tsx', text);

  it.each<[string, number]>([
    [`const a = isRTL ? 'חזרה' : 'Back';`, 1],
    [`const b = <p>{isRTL ? <b>חזרה</b> : <b>Back</b>}</p>;`, 1],
    [`const c = props.isRTL ? 'back' : 'forward';`, 1],
    [`const f = isRTL ? COPY.he : COPY.en;`, 1],
    [`const g = <p>{isRTL ? t['he'].back : label}</p>;`, 1],
    [`const d = isRTL ? 'rotate-180 ml-2' : 'mr-2';`, 0],
    [`const e = isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />;`, 0],
  ])('isRtlTextTernaries(%s) -> %i matches', (snippet, expected) => {
    expect(isRtlTextTernaries(synthetic(snippet))).toHaveLength(expected);
  });

  it('never chooses display text with an isRTL ternary in app/ or components/', () => {
    expect(uiSources.reduce((t, s) => t + countRtlTernaries(s), 0)).toBeGreaterThan(10);
    expect(uiSources.flatMap(isRtlTextTernaries)).toEqual([]);
  });

  it('audits language-keyed copy across app/, components/, and lib/ with zero cross-script leaks (incl. UNIT-8)', () => {
    const sample = languageKeyedCopy(
      synthetic(`const COPY = { he: 'שלום', ar: 'مرحبا (ח.פ.)', en: 'Hello' }; const x = language === 'he' ? 'مرحبا' : 'Hi';`)
    );
    expect(sample.map((c) => c.language)).toEqual(['he', 'ar', 'en', 'he']);
    expect(crossScriptViolations(sample)).toHaveLength(2);

    const all = copySources.flatMap(languageKeyedCopy);
    expect(all.length).toBeGreaterThan(50);
    expect([...new Set(all.map((c) => c.language))].sort()).toEqual([...CODES].sort());

    const UNIT_8_LABEL = /^components\/legal\/(PrivacyPolicyContentView|RulesContentView)\.tsx:\d+ \[(en|ru|fr|ar)\] contains Hebrew: .*\(ח\.פ\.\)/;
    const violations = crossScriptViolations(all);
    expect(violations.filter((v) => !UNIT_8_LABEL.test(v))).toEqual([]);
    expect(violations.filter((v) => UNIT_8_LABEL.test(v))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Member area ratchet (AGENTS.md section 5): every visible string comes from t.member
// ---------------------------------------------------------------------------

const MEMBER_FILES = [
  'app/(auth)/login/page.tsx',
  'app/dashboard/layout.tsx',
  'app/dashboard/page.tsx',
  'components/dashboard/DashboardView.tsx',
  'lib/auth/auth-context.tsx',
];
const DISPLAY_ATTRIBUTES = new Set([
  'placeholder', 'aria-label', 'aria-description', 'aria-placeholder',
  'aria-roledescription', 'aria-valuetext', 'title', 'alt', 'label',
]);
const LANGUAGE_NEUTRAL_TEXT = ['Sim Dream', 'SimDream', 'Boeing', 'Google', 'Facebook', 'Apple', 'Stripe', 'IST', 'pilot@example.com'];
const HTML_ENTITY = /&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/gi;
const LETTER = /\p{L}/u;

function isHardCodedDisplayText(text: string): boolean {
  let rem = text.replace(HTML_ENTITY, ' ');
  for (const neutral of LANGUAGE_NEUTRAL_TEXT) rem = rem.split(neutral).join(' ');
  return LETTER.test(rem);
}

function renderedLiterals(node: ts.Expression): ts.LiteralLikeNode[] {
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return renderedLiterals(node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node];
  if (ts.isTemplateExpression(node)) return [node.head, ...node.templateSpans.map((s) => s.literal)];
  if (ts.isConditionalExpression(node)) return [...renderedLiterals(node.whenTrue), ...renderedLiterals(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return renderedLiterals(node.right);
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      return [...renderedLiterals(node.left), ...renderedLiterals(node.right)];
    }
  }
  return [];
}

function displaySites(source: ts.SourceFile): Array<{ node: ts.Node; texts: string[] }> {
  const sites: Array<{ node: ts.Node; texts: string[] }> = [];
  const textsOf = (lits: ts.LiteralLikeNode[]) => lits.map((l) => l.text);
  walk(source, (node) => {
    if (ts.isJsxText(node) && !node.containsOnlyTriviaWhiteSpaces) {
      sites.push({ node, texts: [node.text] });
    } else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      sites.push({ node, texts: textsOf(renderedLiterals(node.expression)) });
    } else if (ts.isJsxAttribute(node) && DISPLAY_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const init = node.initializer;
      const lits = ts.isStringLiteral(init) ? [init] : ts.isJsxExpression(init) && init.expression ? renderedLiterals(init.expression) : [];
      sites.push({ node, texts: textsOf(lits) });
    }
  });
  return sites;
}

const hardCodedDisplayText = (source: ts.SourceFile): string[] =>
  displaySites(source).flatMap(({ node, texts }) =>
    texts.filter(isHardCodedDisplayText).map((text) => `${location(node)} ${JSON.stringify(text.replace(/\s+/g, ' ').trim())}`)
  );

describe('member area localization ratchet', () => {
  const synthetic = (text: string) => parseSource('synthetic.tsx', text);
  const memberSources = MEMBER_FILES.map((f) => parseSource(path.join(REPO_ROOT, f)));

  it('detects hard-coded display text while allowing dictionary lookups, brands, and LTR telemetry', () => {
    const violations = hardCodedDisplayText(
      synthetic(`
        const heading = <h1>Member Flight Deck Login</h1>;
        const field = <input placeholder="Your name" aria-label={'Email'} />;
        const status = <p title={ok ? copy.hint : 'Fallback'}>{loading ? 'Loading…' : copy.ready}</p>;
        const duration = <span>{\`\${minutes} min\`}</span>;
        const guest = <b>{user?.fullName || 'Guest'}</b>;
        const branded = <button>Continue with Google</button>;
      `)
    );
    expect(violations.map((v) => v.replace(/^synthetic\.tsx:\d+ /, ''))).toEqual([
      '"Member Flight Deck Login"', '"Your name"', '"Email"', '"Fallback"', '"Loading…"', '"min"', '"Guest"', '"Continue with Google"',
    ]);
    expect(
      hardCodedDisplayText(
        synthetic(`
          const ok = (
            <p className="flex text-sky-400" dir="ltr" placeholder={isSignup ? copy.newPassword : '••••••••'}>
              {copy.title} &bull; {start}–{end} IST · <b>Google</b> {copy.count.replace('{count}', String(n))}
              {isAdmin && <span>{nav.adminBoard}</span>}
            </p>
          );
          const email = <input type="email" placeholder="pilot@example.com" />;
        `)
      )
    ).toEqual([]);
  });

  it('renders no hard-coded display text in the member files', () => {
    expect(memberSources.flatMap(displaySites).length).toBeGreaterThan(50);
    expect(memberSources.flatMap(hardCodedDisplayText)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Linguistic quality, Hebrew prefix-hyphen & truthfulness guards
// ---------------------------------------------------------------------------

const BANNED_COPY_PHRASES: Readonly<Partial<Record<Language, readonly RegExp[]>>> = {
  he: [/לפרוש כנפיים אל עבר האופק/, /בעידן של היום/, /מושב הנהג/],
  en: [/\bunleash your dreams\b/i, /\bembark on an unforgettable journey\b/i, /\bgame-changer\b/i, /\bdriver['’]s seat\b/i],
  ru: [/погрузитесь в незабываемую атмосферу/i, /водительское кресло/i],
  fr: [/siège (?:du )?conducteur/i, /embarquez pour un voyage inoubliable/i],
  ar: [/مقعد السائق/, /انطلق في رحلة لا تُنسى/, /علاج الخوف من الطيران/, /مقابض الوقود/],
  es: [/asiento del conductor/i, /embárcate en un viaje inolvidable/i],
  de: [/\bfahrersitz\b/i, /tauchen sie ein in ein unvergessliches erlebnis/i],
};
const FORBIDDEN_AFFIRMATIVE_CLAIMS: readonly RegExp[] = [
  /\bcounts? toward(?:s)? (?:your )?pilot licen[cs]e\b/i,
  /\bofficial logbook stamp\b/i,
  /\bguaranteed (?:cure|airline job|pass)\b/i,
  /ריפוי מובטח/, /חותמת לוגבוק/, /רשיון טיס מובטח/,
  // Legal accuracy guard: instructors hold valid PPL/CPL/ATPL licenses and are not necessarily active airline captains.
  /\b(?:active (?:commercial )?)?airline captains?\b/i,
  /קברניט(?:ים)?(?: חברת| חברות)? תעופה(?: פעיל(?:ים)?)?/,
  /קברניט(?:ים)? פעיל(?:ים)?/,
  /действующ\w+ командир\w*/i,
  /(?:командир|пилот)\w*(?:-инструктор\w*)? авиалайнер\w*/i,
  /commandant\w* de (?:ligne|bord) en activité/i,
  /قبطان خطوط جوية(?: فعلي)?/,
  /comandante(?:s)?(?: de aerolínea)? en activo/i,
  /aktive[rn]? (?:Linien)?(?:Flug)?kapitän\w*|Linienflugkapitän|Linienkapitän/i,
];
const findUnhyphenatedHebrewPrefixes = (text: string) => [...text.matchAll(UNHYPHENATED_HEBREW_PREFIX_RE)].map((m) => m[0].trim());

describe('linguistic quality, Hebrew prefix-hyphen, and truthfulness guards', () => {
  it('enforces Hebrew prefix-hyphenation and Western Latin digits in Arabic copy', () => {
    expect(findUnhyphenatedHebrewPrefixes('טיסה ב737 MAX או בILS ל90 דקות מ₪450')).toEqual(['ב', 'ב', 'ל', 'מ']);
    expect(findUnhyphenatedHebrewPrefixes('טיסה ב-737 MAX או ב-ILS ל-90 דקות מ-₪450')).toEqual([]);

    expect(
      allCopy('he')
        .map(([p, text]) => ({ p, hits: findUnhyphenatedHebrewPrefixes(text), text }))
        .filter(({ hits }) => hits.length > 0)
        .map(({ p, hits, text }) => `${p}: [${hits.join(', ')}] in ${JSON.stringify(text)}`)
    ).toEqual([]);

    expect(
      allCopy('ar')
        .filter(([, text]) => EASTERN_ARABIC_DIGITS.test(text))
        .map(([p, text]) => `${p}: Eastern Arabic digit in ${JSON.stringify(text)}`)
    ).toEqual([]);
  });

  it.each(CODES)('keeps %s copy free of AI-slop, forbidden claims, and retired Stripe voucher wording', (code) => {
    const patterns = [...(BANNED_COPY_PHRASES[code] ?? []), ...FORBIDDEN_AFFIRMATIVE_CLAIMS];
    const violations = allCopy(code).flatMap(([p, text]) =>
      patterns.filter((re) => re.test(text)).map((re) => `${p}: matched ${re} in ${JSON.stringify(text)}`)
    );
    expect(violations).toEqual([]);
    expect(stringLeaves(translations[code].vouchers, 'vouchers').filter(([, text]) => /\bstripe\b/i.test(text))).toEqual([]);
  });

  it('keeps public/data/i18n JSON bundles and namespaces in exact parity with server/registry sources', async () => {
    for (const { code } of LANGUAGES) {
      const expectedBundle = {
        t: translations[code],
        promo45: PROMO_45_TRANSLATIONS[code],
        missionAddons: MISSION_ADDONS_TRANSLATIONS[code],
      };
      expect(JSON.parse(readFileSync(path.join(REPO_ROOT, 'public/data/i18n', `${code}.json`), 'utf8'))).toEqual(
        expectedBundle
      );
      expect(await getServerLocaleBundle(code)).toEqual(expectedBundle);
      for (const ns of COPY_NAMESPACES) {
        expect(
          JSON.parse(readFileSync(path.join(REPO_ROOT, 'public/data/i18n/ns', ns, `${code}.json`), 'utf8')),
          `public/data/i18n/ns/${ns}/${code}.json`
        ).toEqual(resolveNamespaceCopy(ns, code));
      }
    }
  });

  it('localizes facility status, contact presets, and copy tables for es & de without English fallback', () => {
    const sample: LiveFacilityStatus = {
      isOpen: true, israelTimeFormatted: '14:00', currentDayRange: '09:00 – 24:00',
      statusHeadlineEn: 'OPEN NOW', statusSublineEn: 'Tel Aviv Time: 14:00 IST',
      statusHeadlineHe: 'פתוח כעת', statusSublineHe: 'שעון תל אביב: 14:00',
    };
    for (const lang of ['es', 'de'] as const) {
      const h = formatFacilityStatusHeadline(sample, lang);
      const s = formatFacilityStatusSubline(sample, lang);
      expect(h.trim()).not.toBe('');
      expect(h).not.toBe(sample.statusHeadlineEn);
      expect(s.trim()).not.toBe('');
      expect(s).not.toBe(sample.statusSublineEn);
    }
    for (const preset of ROUTE_ORIGIN_PRESETS) {
      for (const lang of ['es', 'de'] as const) {
        expect(PRESET_LOCALIZATIONS[preset.id]?.[lang]).toBeDefined();
        expect(getPresetLabel(preset, lang)).not.toBe(preset.labelEn);
        expect(getPresetSteps(preset, lang, 'transit')).not.toBe(preset.transitStepsEn);
        expect(getPresetSteps(preset, lang, 'driving')).not.toBe(preset.drivingStepsEn);
      }
    }

    const esPairs: Array<[string, string]> = [
      [PRO_COPY.es.heroTitle, PRO_COPY.en.heroTitle],
      [ABOUT_COPY.es.heroTitle, ABOUT_COPY.en.heroTitle],
      [STOREFRONT_CALENDAR_COPY.es.departureTitle, STOREFRONT_CALENDAR_COPY.en.departureTitle],
      [STOREFRONT_ADDON_COPY.es.selectedPlanTitle, STOREFRONT_ADDON_COPY.en.selectedPlanTitle],
      [SUBSCRIPTION_SECTION_COPY.es.title, SUBSCRIPTION_SECTION_COPY.en.title],
      [SUBSCRIPTION_PAGE_COPY.es.heroTitle, SUBSCRIPTION_PAGE_COPY.en.heroTitle],
      [EXPERIENCE_ROUTES_COPY.es.title, EXPERIENCE_ROUTES_COPY.en.title],
      [WIX_SUBSCRIPTION_BOOKING_COPY.es.title, WIX_SUBSCRIPTION_BOOKING_COPY.en.title],
      [CHECKOUT_EXTRAS_COPY.es.giftCertReadyNote, CHECKOUT_EXTRAS_COPY.en.giftCertReadyNote],
    ];
    expect(CHECKOUT_EXTRAS_COPY.en.giftCertSwitchPrefix.trim().length).toBeGreaterThan(0);
    for (const [esVal, enVal] of esPairs) expect(esVal).not.toBe(enVal);
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(pass.copy.es.title).not.toBe(pass.copy.en.title);
      expect(pass.copy.es.curriculum).toHaveLength(pass.copy.en.curriculum.length);
    }
    for (const route of WORLD_ROUTES) {
      expect(route.copy.es.title).not.toBe(route.copy.en.title);
      expect(route.copy.es.airports).toHaveLength(route.airports.length);
    }
    for (const adv of ADVENTURES) expect(adv.copy.es.title).not.toBe(adv.copy.en.title);
  });

  it('provides non-empty, script-clean scheduler badges, identities, and step-1 formatters across all 7 locales', () => {
    const badgeSpecs = [
      [30, 'recreational'], [45, 'recreational'], [60, 'recreational'], [90, 'recreational'],
      [120, 'recreational'], [75, 'recreational'], [60, 'training'], [90, 'fear_of_flying'],
    ] as const;

    for (const lang of CODES) {
      for (const [duration, category] of badgeSpecs) {
        const badge = getPackageFormulaBadge(duration, category, lang);
        expect(badge.text.trim(), `badge.${lang}.${category}.${duration}`).not.toBe('');
        expect(badge.cls).toContain('border-');
      }
      const hydrated = hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', lang), lang);
      for (const pkg of SIMULATOR_PACKAGES) {
        const id = hydrated.getPackageIdentity(pkg.id, pkg.title);
        expect(id.name.trim(), `identity.${lang}.${pkg.id}`).not.toBe('');
        expect(id.hook.trim(), `hook.${lang}.${pkg.id}`).not.toBe('');
      }
      const step1 = SCHEDULER_STEP1_COPY[lang];
      const formatted = [
        ...[0, 1, 2, 5, 12, 21, 100].map((n) => step1.formatAvailableCount(n)),
        step1.tryMission('Mission', 60), step1.guestsIncluded(1), step1.guestsIncluded(2),
        step1.includedInTier(90), step1.saveBadge('₪290'), step1.minutesShort(90),
      ];
      for (const text of formatted) {
        expect(text.trim(), `step1.${lang}`).not.toBe('');
        for (const { pattern } of FORBIDDEN_SCRIPTS[lang]) expect(text, `step1.${lang}`).not.toMatch(pattern);
      }
    }
    expect(getPackageFormulaBadge(75, 'recreational', 'xx' as Language).text).toContain('75m');
    const hydratedEn = hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', 'en'), 'en');
    expect(hydratedEn.getPackageIdentity('pkg-unknown', 'Custom Charter')).toEqual({ name: 'Custom Charter', hook: '' });
    expect(hydratedEn.getPackageIdentity('pkg-unknown')).toEqual({ name: 'pkg-unknown', hook: '' });
  });

  it('enforces owner hardware, deliverable, clinical, Stripe, jumpseat, age 10+, LLBG, fact-lock, Spanish completeness, and SEO invariants across all 7 locales', () => {
    const WORKBOOK_RE = /workbook|audio|חוברת|אודיו|рабоч.*тетрад|аудио|cahier|كراس|cuaderno|arbeitsbuch/i;
    const CONTROLS_RE = /control[- ]loading|משוב עומס|загрузк.*усили|retour d['’]effort|محاكاة الأحمال|carga dinámica|Steuerkraft/i;
    const STALE_JUMPSEAT_RESTRICTION = /\(60.*90|60\s*(?:&|ו-|и|و|y|m)\s*90/i;
    const ALLOWED_ES_EN_IDENTICAL = new Set([
      'contact.addressLine1',
      'contact.addressLine2',
      'workshops.companyPlaceholder',
      'member.dashboard.durationMinutes',
    ]);
    expect(SIMULATOR_PACKAGES.every((p) => p.guestSeats >= 2)).toBe(true);

    const untranslatedEs: string[] = [];
    for (const section of ['footer', 'bookingSuccess', 'workshops', 'contact', 'member'] as const) {
      const enLeaves = new Map(stringLeaves(translations.en[section], section));
      for (const [key, esValue] of stringLeaves(translations.es[section], section)) {
        if (!ALLOWED_ES_EN_IDENTICAL.has(key) && enLeaves.get(key) === esValue) {
          untranslatedEs.push(`${key}: ${JSON.stringify(esValue)}`);
        }
      }
    }
    expect(untranslatedEs).toEqual([]);
    expect(translations.es.packages['pkg-discovery-30'].badge).not.toContain('Discovery');
    expect(translations.es.footer.companyRegLabel).toBe('Reg. N.º');
    expect(translations.es.footer.disclaimer).not.toContain('ח.פ.');

    for (const lang of CODES) {
      const t = translations[lang];
      expect(t.booking.secureNotice, `${lang}.secureNotice`).not.toMatch(/\bstripe\b/i);
      expect(t.vouchers.observersIncluded, `${lang}.vouchers.observersIncluded`).not.toMatch(STALE_JUMPSEAT_RESTRICTION);
      expect(t.workshops.mod1Points.join(' '), `${lang}.mod1Points`).not.toMatch(/certificate|תעוד|сертификат|certificat|شهادة|certificado|zertifikat/i);
      expect(t.packages['pkg-fear-of-flying-90'].features.join(' '), `${lang}.fof`).not.toMatch(WORKBOOK_RE);
      expect(FEAR_COPY[lang].steps.map((s) => s.desc).join(' '), `FEAR_COPY.${lang}`).not.toMatch(WORKBOOK_RE);
      expect(FEAR_COPY[lang].minutes, `FEAR_COPY.${lang}.minutes`).toContain('{count}');
      expect(FEAR_COPY[lang].minutes, `FEAR_COPY.${lang}.minutes`).toContain('45');
      expect(ABOUT_COPY[lang].locDesc, `ABOUT_COPY.${lang}.locDesc`).toContain('9');
      expect(ABOUT_COPY[lang].locDesc, `ABOUT_COPY.${lang}.locDesc`).not.toMatch(/(?:^|[\s\-ו])8\b/);
      expect(BOOKING_BLUEPRINT_COPY[lang].handsOnDesc(60), `blueprint.${lang}`).not.toMatch(/control[- ]loading|הגאים ממונעים|моторизованн.*управлен/i);
      expect(ABOUT_COPY[lang].specsControlsDesc, `about.${lang}`).not.toMatch(CONTROLS_RE);
      expect(PRO_COPY[lang].techSpecsControlsDesc, `pro.${lang}`).not.toMatch(CONTROLS_RE);
      expect(JSON.stringify([t.hero, t.whyUs, t.routeGate, t.howItWorks, t.experiences]), `Home.${lang}`).not.toMatch(/control[- ]loading|עומס בקרה|загрузк.*орган|LEAP-1B/i);
      expect(`${t.hero.badge} ${t.hero.subtitle} ${t.footer.missionDesc}`, `age10.${lang}`).not.toMatch(/מגיל 10|גיל מינימלי|ages?\s*10|10\+|с 10 лет|dès 10 ans|من عمر 10|desde 10 años|ab 10 Jahren|mindestalter/i);
      expect(t.packages['pkg-discovery-30'].features.join(' '), `jumpseats.${lang}`).not.toMatch(/\b1\s+(?:guest|invit|гост|gast)|אורח אחד|مرافق واحد/i);
      expect(t.booking.step2Subtitle, `${lang}.step2Subtitle`).not.toContain('LLBG');
      expect(t.bookingSuccess.manifestBadge, `${lang}.manifestBadge`).not.toContain('LLBG');
    }

    expect(HOME_READOUTS_NAMESPACE_COPY_HE.readouts.timeline).toEqual(HOME_READOUTS_COPY.he.timeline);
    expect(readFileSync(path.join(REPO_ROOT, 'components/home/HomeRouteGate.tsx'), 'utf8')).not.toContain('data-route-telemetry');
    expect(buildLlmsTxt()).not.toContain('ח.פ.');
    expect(JSON.stringify(SEO_COPY_DE)).not.toContain('\u00AD');
    expect(ABOUT_COPY.ru.audienceProfiles.map((p) => p.desc).join(' ')).not.toMatch(/терапевтич/i);
    expect(ABOUT_COPY.ar.audienceProfiles.map((p) => p.desc).join(' ')).not.toContain('علاجية');
    expect(translations.he.contact.subtitle).not.toContain('טיפול');
    expect(PAGE_SEO_DEFINITIONS.experiences.description).not.toMatch(/therapy/i);
    for (const [k, def] of Object.entries(PAGE_SEO_DEFINITIONS)) expect(def.title, `SEO ${k}`).not.toMatch(HEBREW);
    expect(PAGE_SEO_DEFINITIONS.rules.description).not.toMatch(HEBREW);
    const fofPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90');
    expect(fofPkg?.description).not.toContain('45–60');
    expect(fofPkg?.description).toContain('45 minutes');
    expect(fofPkg?.features.join(' ')).not.toMatch(/workbook|relaxation audio/i);
  });

  it('never exposes the internal Wix platform name in customer-facing copy outside /privacy-policy', () => {
    const violations: string[] = [];

    for (const lang of CODES) {
      for (const [p, v] of stringLeaves(translations[lang])) if (WIX_WORD.test(v)) violations.push(`translations.${lang}.${p}: ${JSON.stringify(v)}`);
      for (const [p, v] of stringLeaves(WIX_SUBSCRIPTION_BOOKING_COPY[lang])) if (WIX_WORD.test(v)) violations.push(`wix-sub.${lang}.${p}: ${JSON.stringify(v)}`);
      for (const ns of COPY_NAMESPACES) {
        for (const [p, v] of stringLeaves(resolveNamespaceCopy(ns, lang))) if (WIX_WORD.test(v)) violations.push(`ns.${ns}.${lang}.${p}: ${JSON.stringify(v)}`);
      }
    }
    for (const dir of ['lib/loyalty/copy', 'lib/loyalty/member-copy', 'lib/refund/copy', 'lib/legal/content', 'lib/ground-school']) {
      for (const file of sourceFiles(dir)) {
        const rel = path.relative(REPO_ROOT, file);
        if (rel.startsWith('lib/legal/content/privacy.')) continue;
        for (const text of literalTexts(parseSource(file))) if (WIX_WORD.test(text)) violations.push(`${rel}: ${JSON.stringify(text)}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('audits Ground School 7-locale copy, curriculum, materials, and formatGroundSchoolTuition for parity, script purity, Western digits, and zero Wix leaks', () => {
    expect(GROUND_SCHOOL_LESSONS).toHaveLength(16);
    expect(GROUND_SCHOOL_LESSONS.reduce((sum, l) => sum + l.academicHours, 0)).toBe(GROUND_SCHOOL_ACADEMIC_HOURS);
    expect(GROUND_SCHOOL_READING_ASSIGNMENTS.length).toBeGreaterThan(0);
    expect(GROUND_SCHOOL_FAA_REFERENCES.length).toBeGreaterThan(0);

    for (const lang of CODES) {
      const copy = GROUND_SCHOOL_COPY[lang];
      expect(shapeOf(copy), `ground-school.${lang}`).toEqual(shapeOf(GROUND_SCHOOL_COPY.en));
      const leaves = stringLeaves(copy, `groundSchool.${lang}`);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      for (const [p, text] of leaves) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${p} contains ${name}`).toBe(false);
        }
        expect(WIX_WORD.test(text), `${p} exposes Wix`).toBe(false);
        expect(/\bPHAK\b/i.test(text), `${p} exposes raw PHAK acronym`).toBe(false);
        expect(/\bSim Dream\b/.test(text), `${p} uses two-word Sim Dream instead of SimDream`).toBe(false);
        if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${p} Eastern Arabic digits`).toBe(false);
      }

      const tuition = formatGroundSchoolTuition(lang);
      expect(tuition).toMatch(/5[,. \u00A0\u202F]?400/);
      expect(EASTERN_ARABIC_DIGITS.test(tuition), `tuition.${lang}`).toBe(false);
      const ifrTuition = formatGroundSchoolTuition(lang, 'ifr');
      expect(ifrTuition).toMatch(/4[,. \u00A0\u202F]?500/);
      expect(EASTERN_ARABIC_DIGITS.test(ifrTuition), `tuition.ifr.${lang}`).toBe(false);
      const cplTuition = formatGroundSchoolTuition(lang, 'cpl');
      expect(cplTuition).toMatch(/3[,. \u00A0\u202F]?600/);
      expect(EASTERN_ARABIC_DIGITS.test(cplTuition), `tuition.cpl.${lang}`).toBe(false);
    }

    const staticLeaves = [
      ...stringLeaves(GROUND_SCHOOL_CURRICULA, 'curriculum'),
      ...stringLeaves(GROUND_SCHOOL_READING_PLANS, 'readings'),
      ...stringLeaves(GROUND_SCHOOL_FAA_REFERENCES, 'references'),
    ];
    expect(
      staticLeaves.filter(
        ([p, text]) =>
          text.trim() === '' ||
          WIX_WORD.test(text) ||
          (!/\.(id|url)$/.test(p) && /\bPHAK\b/i.test(text)),
      ),
    ).toEqual([]);
  });

  it('audits Ground School 7-locale oralPrep copy for structure, registry facts, script purity, Hebrew hyphenation, and zero jargon or guarantee leaks', () => {
    const GUARANTEE_RE = /\bguarante(?:e|ed|es|ing)\b|מבטיח|הבטחת|מובטח|гарант|garanti|تضمن|مضمون/i;
    const BARE_ACS_RE = /(?<!FAA-S-)\bACS\b(?!-6C)/;
    const BARE_PHAK_RE = /\bPHAK\b/i;

    for (const lang of CODES) {
      const oralPrep = GROUND_SCHOOL_COPY[lang].oralPrep;
      expect(oralPrep, `oralPrep.${lang}`).toBeDefined();
      expect(shapeOf(oralPrep), `oralPrep.${lang}.shape`).toEqual(shapeOf(GROUND_SCHOOL_COPY.en.oralPrep));
      expect(oralPrep.sessions, `oralPrep.${lang}.sessions`).toHaveLength(GROUND_SCHOOL_ORAL_PREP.sessionCount);
      expect(oralPrep.benefits, `oralPrep.${lang}.benefits`).toHaveLength(5);

      const leaves = stringLeaves(oralPrep, `groundSchool.${lang}.oralPrep`);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);

      const patterns = [...(BANNED_COPY_PHRASES[lang] ?? []), ...FORBIDDEN_AFFIRMATIVE_CLAIMS];
      for (const [p, text] of leaves) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${p} contains ${name}`).toBe(false);
        }
        expect(WIX_WORD.test(text), `${p} exposes Wix`).toBe(false);
        expect(BARE_PHAK_RE.test(text), `${p} exposes raw PHAK`).toBe(false);
        expect(GUARANTEE_RE.test(text), `${p} contains pass-guarantee claim`).toBe(false);
        expect(/\bSim Dream\b/.test(text), `${p} uses two-word Sim Dream`).toBe(false);
        if (lang !== 'en') {
          expect(BARE_ACS_RE.test(text), `${p} exposes bare ACS acronym without localized explanation`).toBe(false);
        }
        for (const re of patterns) {
          expect(re.test(text), `${p} matched ${re}`).toBe(false);
        }
        if (lang === 'ar') {
          expect(EASTERN_ARABIC_DIGITS.test(text), `${p} Eastern Arabic digits`).toBe(false);
          expect(HEBREW.test(text), `${p} contains Hebrew`).toBe(false);
        }
        if (lang === 'he') {
          expect(ARABIC.test(text), `${p} contains Arabic`).toBe(false);
          expect(findUnhyphenatedHebrewPrefixes(text), `${p} unhyphenated Hebrew prefix`).toEqual([]);
        }
        if (lang === 'de') {
          expect(text.includes('\u00AD'), `${p} soft hyphen`).toBe(false);
        }
      }

      expect(oralPrep.hourlyRateNote, `oralPrep.${lang}.hourlyRateNote`).toContain(String(GROUND_SCHOOL_ORAL_PREP.hourlyRateIls));
      expect(oralPrep.sessionsMeta, `oralPrep.${lang}.sessionsMeta`).toContain(String(GROUND_SCHOOL_ORAL_PREP.totalHours));
      expect(oralPrep.sessionsMeta, `oralPrep.${lang}.sessionsMeta`).toContain(String(GROUND_SCHOOL_ORAL_PREP.sessionCount));
      expect(oralPrep.sessionsMeta, `oralPrep.${lang}.sessionsMeta`).toContain(String(GROUND_SCHOOL_ORAL_PREP.hoursPerSession));
      expect(oralPrep.tuitionDetail, `oralPrep.${lang}.tuitionDetail`).toContain(String(GROUND_SCHOOL_ORAL_PREP.totalHours));
      expect(oralPrep.tuitionDetail, `oralPrep.${lang}.tuitionDetail`).toContain(String(GROUND_SCHOOL_ORAL_PREP.hourlyRateIls));
      expect(JSON.stringify(oralPrep), `oralPrep.${lang}.acsCode`).toContain(GROUND_SCHOOL_ORAL_PREP.acsCode);

      const profile = GROUND_SCHOOL_COPY[lang].instructorProfile;
      expect(profile, `instructorProfile.${lang}`).toBeDefined();
      expect(shapeOf(profile), `instructorProfile.${lang}.shape`).toEqual(shapeOf(GROUND_SCHOOL_COPY.en.instructorProfile));
      expect(profile.highlights, `instructorProfile.${lang}.highlights`).toHaveLength(4);
      expect(profile.bioParagraphs, `instructorProfile.${lang}.bioParagraphs`).toHaveLength(4);
      const profileLeaves = stringLeaves(profile, `groundSchool.${lang}.instructorProfile`);
      expect(profileLeaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      for (const [p, text] of profileLeaves) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${p} contains ${name}`).toBe(false);
        }
        expect(WIX_WORD.test(text), `${p} exposes Wix`).toBe(false);
        expect(/\bSim Dream\b/.test(text), `${p} uses two-word Sim Dream`).toBe(false);
        if (lang === 'ar') {
          expect(EASTERN_ARABIC_DIGITS.test(text), `${p} Eastern Arabic digits`).toBe(false);
          expect(HEBREW.test(text), `${p} contains Hebrew`).toBe(false);
        }
        if (lang === 'he') {
          expect(ARABIC.test(text), `${p} contains Arabic`).toBe(false);
          expect(findUnhyphenatedHebrewPrefixes(text), `${p} unhyphenated Hebrew prefix`).toEqual([]);
        }
      }
      const profileBlob = JSON.stringify(profile);
      expect(profileBlob, `instructorProfile.${lang} 86%`).toContain('86');
      expect(profileBlob, `instructorProfile.${lang} HS-125`).toContain('HS-125');
      expect(profileBlob, `instructorProfile.${lang} Hawker 800XPi`).toContain('Hawker 800XPi');
      expect(profileBlob, `instructorProfile.${lang} Gadfin`).toContain('Gadfin Ltd.');

      const additional = GROUND_SCHOOL_COPY[lang].additionalInstructors;
      expect(additional, `additionalInstructors.${lang}`).toHaveLength(1);
      expect(shapeOf(additional), `additionalInstructors.${lang}.shape`).toEqual(
        shapeOf(GROUND_SCHOOL_COPY.en.additionalInstructors)
      );
      const oleg = additional[0]!;
      expect(oleg.id).toBe('oleg-kazak');
      expect(oleg.highlights, `additionalInstructors.${lang}[0].highlights`).toHaveLength(4);
      expect(oleg.bioParagraphs, `additionalInstructors.${lang}[0].bioParagraphs`).toHaveLength(3);
      const olegLeaves = stringLeaves(oleg, `groundSchool.${lang}.additionalInstructors[0]`);
      expect(olegLeaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      for (const [p, text] of olegLeaves) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${p} contains ${name}`).toBe(false);
        }
        expect(WIX_WORD.test(text), `${p} exposes Wix`).toBe(false);
        expect(/\bSim Dream\b/.test(text), `${p} uses two-word Sim Dream`).toBe(false);
        if (lang === 'ar') {
          expect(EASTERN_ARABIC_DIGITS.test(text), `${p} Eastern Arabic digits`).toBe(false);
          expect(HEBREW.test(text), `${p} contains Hebrew`).toBe(false);
        }
        if (lang === 'he') {
          expect(ARABIC.test(text), `${p} contains Arabic`).toBe(false);
          expect(findUnhyphenatedHebrewPrefixes(text), `${p} unhyphenated Hebrew prefix`).toEqual([]);
        }
      }
      const olegBlob = JSON.stringify(oleg);
      expect(olegBlob, `additionalInstructors.${lang} Gold Seal`).toContain('Gold Seal');
      expect(olegBlob, `additionalInstructors.${lang} ATP`).toContain('ATP');
      expect(olegBlob, `additionalInstructors.${lang} 50`).toContain('50');
      expect(olegBlob, `additionalInstructors.${lang} MBA`).toContain('MBA');
    }
  });

  it('audits WORKSHOP_TIERS and 7-locale page-faqs namespace for parity, script purity, digits, hyphenation, clinical framing, and registry facts', () => {
    const crmPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-corporate-crm')!;
    expect(WORKSHOP_TIERS.halfDay).toEqual({
      id: 'half-day',
      bookable: true,
      packageId: crmPkg.id,
      durationMinutes: crmPkg.durationMinutes,
      durationHours: crmPkg.durationMinutes / 60,
      maxParticipants: crmPkg.guestSeats,
      priceIls: crmPkg.priceIls,
    });
    expect(WORKSHOP_TIERS.fullDay).toEqual({
      id: 'full-day',
      bookable: false,
      durationMinutes: 480,
      durationHours: 8,
      maxParticipants: 12,
      priceIls: 11900,
    });
    expect(SIMULATOR_PACKAGES.some((p) => p.priceIls === WORKSHOP_TIERS.fullDay.priceIls)).toBe(false);
    expect(COPY_NAMESPACES).toContain('page-faqs');

    const EXPECTED_COUNTS = {
      experiences: 6,
      vouchers: 4,
      fearOfFlying: 4,
      groundSchool: 5,
      pro: 5,
      workshops: 4,
    } as const;
    const PAGE_FAQ_KEYS = Object.keys(EXPECTED_COUNTS) as Array<keyof typeof EXPECTED_COUNTS>;
    const FORBIDDEN_CLINICAL = /\b(therapy|терапия|terapia|therapie)\b|טיפול\s+רפואי|علاج\s+طبي/i;
    const CBT_CO_LEAD_RE = /CBT|TCC|КПТ/;
    const RULES_CHAPTER_9_RE: Record<Language, RegExp> = {
      he: /תקנון המרכז \(פרק 9\)/,
      en: /Facility Rules \(Chapter 9\)/,
      ru: /Правилам центра \(глава 9\)/,
      fr: /Règlement du centre \(chapitre 9\)/,
      ar: /قواعد المركز \(الفصل 9\)/,
      es: /Reglamento del centro \(capítulo 9\)/,
      de: /Nutzungsbedingungen, Kapitel 9/,
    };

    for (const lang of CODES) {
      const dict = PAGE_FAQS_COPY[lang];
      expect(shapeOf(dict), `page-faqs.${lang}`).toEqual(shapeOf(PAGE_FAQS_COPY.en));
      expect(Object.keys(dict).sort()).toEqual([...PAGE_FAQ_KEYS].sort());

      for (const pageKey of PAGE_FAQ_KEYS) {
        const section = dict[pageKey];
        expect(section.faqs, `page-faqs.${lang}.${pageKey}`).toHaveLength(EXPECTED_COUNTS[pageKey]);
        for (const faq of section.faqs) {
          const words = faq.answer.trim().split(/\s+/).length;
          expect(words, `page-faqs.${lang}.${pageKey} answer word count (${words})`).toBeGreaterThanOrEqual(20);
          expect(words, `page-faqs.${lang}.${pageKey} answer word count (${words})`).toBeLessThanOrEqual(95);
        }
      }

      const leaves = stringLeaves(dict, `pageFaqs.${lang}`);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      const patterns = [...(BANNED_COPY_PHRASES[lang] ?? []), ...FORBIDDEN_AFFIRMATIVE_CLAIMS];
      for (const [p, text] of leaves) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${p} contains ${name}`).toBe(false);
        }
        expect(WIX_WORD.test(text), `${p} exposes Wix`).toBe(false);
        expect(/\bPHAK\b/i.test(text), `${p} exposes raw PHAK`).toBe(false);
        expect(/\bSim Dream\b/.test(text), `${p} uses two-word Sim Dream`).toBe(false);
        expect(/\+₪/.test(text), `${p} uses raw +₪`).toBe(false);
        expect(text.includes('/rules#'), `${p} exposes raw /rules# slug`).toBe(false);
        expect(
          /(?:\b(?:from|between|von|de)|בין|من|с)\s+\d{2}:\d{2}–\d{2}:\d{2}/i.test(text),
          `${p} preposition before en-dash time range`,
        ).toBe(false);
        for (const re of patterns) {
          expect(re.test(text), `${p} matched ${re}`).toBe(false);
        }
        if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${p} Eastern Arabic digits`).toBe(false);
        if (lang === 'he') expect(findUnhyphenatedHebrewPrefixes(text), `${p} unhyphenated Hebrew prefix`).toEqual([]);
        if (lang === 'de') expect(text.includes('\u00AD'), `${p} soft hyphen`).toBe(false);
        expect(FORBIDDEN_CLINICAL.test(text), `${p} clinical claim: ${text}`).toBe(false);
      }

      const expText = JSON.stringify(dict.experiences);
      for (const token of ['₪450', '₪490', '10:00', '22:00', '09:00', '17:00', '19:00', '23:00', '10', '2', '36']) {
        expect(expText, `pageFaqs.${lang}.experiences ${token}`).toContain(token);
      }
      expect(expText, `pageFaqs.${lang}.experiences 24000`).toMatch(/24[,. \u00A0\u202F]?000/);

      const voucherText = JSON.stringify(dict.vouchers);
      for (const token of ['₪50', '₪1,000', '2', '5']) {
        expect(voucherText, `pageFaqs.${lang}.vouchers ${token}`).toContain(token);
      }
      expect(voucherText, `pageFaqs.${lang}.vouchers stale 1590`).not.toContain('1,590');

      const fofText = JSON.stringify(dict.fearOfFlying);
      for (const token of ['₪690', '₪350']) {
        expect(fofText, `pageFaqs.${lang}.fearOfFlying ${token}`).toContain(token);
      }
      expect(fofText, `pageFaqs.${lang}.fearOfFlying rules chapter 9`).toMatch(RULES_CHAPTER_9_RE[lang]);
      expect(fofText, `pageFaqs.${lang}.fearOfFlying CBT`).toMatch(CBT_CO_LEAD_RE);

      const gsText = JSON.stringify(dict.groundSchool);
      for (const token of ['₪5,400', '₪4,500', '₪3,600', '₪3,000', '₪500', GROUND_SCHOOL_ORAL_PREP.acsCode, '8', '60', '6', '50', '4', '40', '3']) {
        expect(gsText, `pageFaqs.${lang}.groundSchool ${token}`).toContain(token);
      }

      const proText = JSON.stringify(dict.pro);
      for (const token of ['₪690', '₪808', '₪950', '₪1,285', '₪1,710', '₪3,635', '₪4,040']) {
        expect(proText, `pageFaqs.${lang}.pro ${token}`).toContain(token);
      }

      const wsText = JSON.stringify(dict.workshops);
      for (const token of ['₪7,900', '₪11,900', '4', '8', '10', '12']) {
        expect(wsText, `pageFaqs.${lang}.workshops ${token}`).toContain(token);
      }
    }
  });

  it('enforces Wave 19 & Tier 1 7-locale copy, accessibility, gift-email, calendar numerals, and brand-accuracy guards', () => {
    // No false Level-D claims, localized PRO titles, non-clinical FoF, captain-authentic Express Shop, /contact hours & 5m arrival.
    expect(SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-assessment-prep-120')!.features.join(' ')).not.toMatch(/Level-D/i);
    expect(FEAR_COPY.he.badge).not.toContain('טיפול בחשיפה');
    expect(FEAR_COPY.he.pillars[2].title).not.toContain('טיפול בחשיפה');
    expect(SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90')?.badge).not.toBe('Life Changing');
    expect(CONTACT_COPY_HE).toEqual(CONTACT_COPY.he);
    expect(CONTACT_COPY_HE.saturday).toBe('שבת:');
    expect(CONTACT_COPY_HE.minAgeValue).not.toContain('10+ ומעלה');
    expect(translations.he.contact.badge).not.toContain('מבצעי טיסה');
    expect(CONTACT_COPY.ar.unitMinFew).toBe('دقائق');
    expect(CONTACT_COPY_HE.reservationPolicyValue).toContain(String(FACILITY_INFO.requirements.arriveEarlyMinutes));
    expect(CALENDAR_LOCALES.ar).toBe('ar-IL-u-nu-latn');
    expect(EASTERN_ARABIC_DIGITS.test(formatCalendarDayNumber(15, 'ar'))).toBe(false);
    expect(EASTERN_ARABIC_DIGITS.test(formatCalendarDate('2026-05-15', 'ar', 'long'))).toBe(false);
    expect(readFileSync(path.join(REPO_ROOT, 'components/home/HomeHero.tsx'), 'utf8')).not.toContain('hero-micro-trust');
    expect([resolveGiftCertEmailCopy('he').dir, resolveGiftCertEmailCopy('ar').dir, resolveGiftCertEmailCopy('en').dir]).toEqual(['rtl', 'rtl', 'ltr']);

    // Corporate CRM JSON-LD routes to /workshops, and live status subline toggles IDT/IST dynamically.
    const graph = buildSiteStructuredData('https://www.simdream.co.il', 'en')['@graph'];
    const business = graph.find((n) => Array.isArray(n['@type']) && n['@type'].includes('LocalBusiness')) as { hasOfferCatalog?: Array<{ itemListElement?: Array<{ url?: string; name?: string }> }> };
    expect((business.hasOfferCatalog ?? []).flatMap((c) => c.itemListElement ?? []).find((o) => o.name?.includes('Corporate CRM'))?.url).toBe('https://www.simdream.co.il/en/workshops');
    expect(getLiveFacilityStatus(new Date('2026-07-15T10:00:00Z')).statusSublineEn).toContain('IDT');
    expect(getLiveFacilityStatus(new Date('2026-12-15T10:00:00Z')).statusSublineEn).toContain('IST');

    for (const lang of CODES) {
      expect(translations[lang].packages['pkg-assessment-prep-120'].features.join(' '), lang).not.toMatch(/Level-D/i);
      if (lang !== 'en' && lang !== 'es') {
        for (const id of ['pkg-pro-60', 'pkg-pro-90', 'pkg-assessment-prep-120'] as const) {
          expect(translations[lang].packages[id].title, `${lang}.${id}`).not.toContain('Airline Interview Prep');
        }
      }
      expect(STOREFRONT_EXPRESS_COPY[lang].vatAndInstructor, lang).not.toMatch(/Certified Instructor|מדריך מוסמך|Zertifizierter Fluglehrer/i);
      expect(CONTACT_COPY[lang].saturday, lang).not.toMatch(/מוצ״ש|evening|вечер|soir|مساءً|noche|Abend/i);
      expect(CONTACT_COPY[lang].reservationPolicyValue, lang).toContain(String(FACILITY_INFO.requirements.arriveEarlyMinutes));
      expect(CONTACT_COPY[lang].calcSubtitle, lang).not.toMatch(/GPS/i);
      expect(CONTACT_COPY[lang].choosePreset, lang).not.toMatch(/^1\./);
      expect(CONTACT_COPY[lang].openNow, lang).toMatch(/appointment|תיאום|запис|réservation|حجز|reserva|Buchung/i);
      expect(CONTACT_COPY[lang].minAgeNote, lang).toContain('10–15');
      expect(CONTACT_COPY[lang].minAgeNote, lang).toContain('18');
      expect(CONTACT_COPY[lang].lateArrivalNote, lang).toContain(String(FACILITY_INFO.requirements.lateThresholdMinutes));
      const herzliyaSteps = getPresetSteps(ROUTE_ORIGIN_PRESETS.find((p) => p.id === 'herzliya-north')!, lang, 'transit');
      expect(herzliyaSteps, `${lang} herzliya no Red Line`).not.toMatch(/הקו האדום|Red Line|Ligne Rouge|الخط الأحمر|Línea Roja|Rote Linie|Красн/i);
      const rishonSteps = getPresetSteps(ROUTE_ORIGIN_PRESETS.find((p) => p.id === 'rishon-south')!, lang, 'transit');
      expect(rishonSteps, `${lang} rishon mentions HaShalom`).toMatch(/השלום|HaShalom|Ха-Шалом|هشالوم/i);
      expect(GIFT_CERT_EMAIL_COPY[lang].venueFooter, lang).toContain(FACILITY_INFO.contact.phoneDisplay);

      const a11y = ACCESSIBILITY_COPY[lang];
      const footerLabel = ACCESSIBILITY_FOOTER_LABEL[lang];
      expect(a11y.sections).toHaveLength(4);
      const a11yText = [footerLabel, a11y.badge, a11y.title, a11y.legalLine, a11y.address, a11y.versionLabel, a11y.intro, a11y.contactQuestion, a11y.rulesLinkLabel, ...a11y.sections.flatMap((s) => [s.title, ...s.items])].join('\n');
      for (const token of [FACILITY_INFO.companyRegistrationNumber, FACILITY_INFO.contact.phoneDisplay, FACILITY_INFO.contact.email, '5568', 'WCAG', '200', '25', '3']) expect(a11yText, `${lang} ${token}`).toContain(token);
      expect(a11yText, `${lang} named accessibility contact`).toMatch(/Pilot John|ג׳ון|Джон|Pilote John|جون|Piloto John/);
      expect(a11yText, `${lang} no Wix`).not.toMatch(/\bwix\b/i);
      if (lang === 'he') expect(findUnhyphenatedHebrewPrefixes(a11yText), `a11y.he unhyphenated Hebrew prefix`).toEqual([]);

      const trustOps = CHECKOUT_OPS_REMINDER[lang];
      expect(trustOps, `${lang} trust no Wix`).not.toMatch(/\bwix\b/i);

      for (const [label, blob] of [[`giftEmail.${lang}`, GIFT_CERT_EMAIL_COPY[lang]], [`a11y.${lang}`, a11yText], [`trust.${lang}`, trustOps]] as const) {
        const leaves = typeof blob === 'string' ? [[label, blob] as const] : stringLeaves(blob, label);
        for (const [k, text] of leaves) {
          for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) expect(pattern.test(text), `${k} leaked ${name}`).toBe(false);
          if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${k} Eastern Arabic digits`).toBe(false);
        }
      }
    }
  });

  it('keeps consumer single-session packages free of PRO/IFR/V1 promises and validates 7-locale Experience vs. PRO comparison', () => {
    const FORBIDDEN_CONSUMER_PRO_TERMS = /\b(?:V1|Raw Data|IFR|ILS|QRH|Pro pilot|Profi-Pilot|Piloto pro)\b|טייס מקצועי|طيار محترف/i;
    for (const pkgId of ['pkg-ultimate-90', 'pkg-grand-120'] as const) {
      const registryPkg = SIMULATOR_PACKAGES.find((p) => p.id === pkgId)!;
      const registryText = [registryPkg.shortDesc, registryPkg.description, ...registryPkg.features].join(' ');
      expect(registryText, `registry.${pkgId}`).not.toMatch(FORBIDDEN_CONSUMER_PRO_TERMS);
    }
    for (const lang of CODES) {
      for (const pkgId of ['pkg-ultimate-90', 'pkg-grand-120'] as const) {
        const entry = translations[lang].packages[pkgId];
        const blob = [entry.shortDesc, entry.description, ...entry.features].join(' ');
        expect(blob, `translations.${lang}.${pkgId}`).not.toMatch(FORBIDDEN_CONSUMER_PRO_TERMS);
      }
      const xwindAddon = MISSION_ADDONS_TRANSLATIONS[lang]['addon-xwind-ifr'];
      expect(`${xwindAddon.name} ${xwindAddon.description}`, `addon-xwind-ifr.${lang}`).not.toMatch(FORBIDDEN_CONSUMER_PRO_TERMS);
      expect(xwindAddon.description, `addon-xwind-ifr.${lang} keeps 30`).toContain('30');

      const extremeCombo = STOREFRONT_EXPRESS_COPY[lang].quickCombos.find((c) => c.id === 'combo-extreme-ops')!;
      expect(`${extremeCombo.badge} ${extremeCombo.title} ${extremeCombo.subtitle}`, `combo-extreme-ops.${lang}`).not.toMatch(
        FORBIDDEN_CONSUMER_PRO_TERMS
      );

      const cmp = PRO_COPY[lang].comparison;
      expect(cmp.rows, `pro.comparison.${lang}`).toHaveLength(5);
      expect(translations[lang].experiences.recreationalScopeNote.trim(), `scopeNote.${lang}`).not.toBe('');
      expect(translations[lang].experiences.recreationalScopeLink.trim(), `scopeLink.${lang}`).not.toBe('');
      for (const [k, text] of stringLeaves(cmp, `proComparison.${lang}`)) {
        expect(text.trim(), k).not.toBe('');
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) expect(pattern.test(text), `${k} leaked ${name}`).toBe(false);
        if (lang === 'ar') expect(EASTERN_ARABIC_DIGITS.test(text), `${k} Eastern Arabic digits`).toBe(false);
        if (lang === 'he') expect(findUnhyphenatedHebrewPrefixes(text), `${k} unhyphenated Hebrew prefix`).toEqual([]);
      }
    }
  });
});
