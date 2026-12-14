import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import {
  FACILITY_INFO,
  ROUTE_ORIGIN_PRESETS,
  formatFacilityStatusHeadline,
  formatFacilityStatusSubline,
  type LiveFacilityStatus,
} from '@/lib/config/facility-info';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { ABOUT_COPY } from '@/components/about/about-copy';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { PRO_COPY } from '@/components/pro/pro-copy';
import { PAGE_SEO_DEFINITIONS } from '@/lib/seo/seo-config';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import { STOREFRONT_ADDON_COPY, STOREFRONT_CALENDAR_COPY } from '@/components/scheduler/storefront-copy';
import { PRESET_LOCALIZATIONS, getPresetLabel, getPresetSteps } from '@/lib/contact/preset-localizations';
import { ADVENTURES, EXPERIENCE_ROUTES_COPY, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES, SUBSCRIPTION_SECTION_COPY } from '@/lib/data/subscription-passes';
import { CONSENT_COPY } from '@/components/consent/consent-copy';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { COPY_NAMESPACES, resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import { getPackageIdentity, SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import { LANGUAGES, getLocalizedAddons, getLocalizedPackages, translations, type Language } from '@/lib/i18n/translations';
import { REPO_ROOT, literalTexts, location, parseSource, sourceFiles, walk } from './_support/source';

const CODES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[֐-׿]/;
const ARABIC = /[؀-ۿ]/;
/** Scripts that must never appear in each language's copy (AGENTS.md section 5). */
const FORBIDDEN_SCRIPTS: Record<Language, Array<{ name: string; pattern: RegExp }>> = {
  he: [{ name: 'Arabic', pattern: ARABIC }],
  ar: [{ name: 'Hebrew', pattern: HEBREW }],
  en: [{ name: 'Hebrew', pattern: HEBREW }, { name: 'Arabic', pattern: ARABIC }],
  ru: [{ name: 'Hebrew', pattern: HEBREW }, { name: 'Arabic', pattern: ARABIC }],
  fr: [{ name: 'Hebrew', pattern: HEBREW }, { name: 'Arabic', pattern: ARABIC }],
  es: [{ name: 'Hebrew', pattern: HEBREW }, { name: 'Arabic', pattern: ARABIC }],
  de: [{ name: 'Hebrew', pattern: HEBREW }, { name: 'Arabic', pattern: ARABIC }],
};

type Shape = string | Shape[] | { [key: string]: Shape };

function shapeOf(value: unknown): Shape {
  if (Array.isArray(value)) return value.map(shapeOf);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, shapeOf(child)])
    );
  }
  return typeof value;
}

function stringLeaves(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((child, index) => stringLeaves(child, `${path}[${index}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => stringLeaves(child, path ? `${path}.${key}` : key));
  }
  return [];
}

/** Every customer-facing string for a language: the dictionary plus the localized catalog. */
function allCopy(language: Language): Array<[string, string]> {
  return [
    ...stringLeaves(translations[language], 'translations'),
    ...stringLeaves(getLocalizedPackages(language), 'packages'),
    ...stringLeaves(getLocalizedAddons(language), 'addons'),
  ];
}

const PLACEHOLDER = /\{\{\s*[\w.]+\s*\}\}|\{[\w.]+\}|%[sd]|\$\{[\w.]+\}/g;
const placeholders = (text: string) => (text.match(PLACEHOLDER) ?? []).sort();

describe('translations dictionary', () => {
  it('ships exactly the six supported languages, with Hebrew and Arabic right-to-left', () => {
    expect(Object.keys(translations).sort()).toEqual([...CODES].sort());
    expect(Object.fromEntries(LANGUAGES.map((language) => [language.code, language.dir]))).toEqual({
      en: 'ltr',
      he: 'rtl',
      ru: 'ltr',
      fr: 'ltr',
      ar: 'rtl',
      es: 'ltr',
      de: 'ltr',
    });
  });

  it.each(CODES.filter((code) => code !== 'en'))('gives %s exactly the same key tree as English', (code) => {
    expect(shapeOf(translations[code])).toEqual(shapeOf(translations.en));
  });

  it.each(CODES)('has no empty strings in %s', (code) => {
    const leaves = allCopy(code);
    expect(leaves.length).toBeGreaterThan(500);
    expect(leaves.filter(([, text]) => text.trim() === '').map(([path]) => path)).toEqual([]);
  });

  it.each(CODES)('uses the canonical company registration number in %s legal summary copy', (code) => {
    const legalSummary = translations[code].footer.rulesPoint1;
    expect(legalSummary).toContain(FACILITY_INFO.companyRegistrationNumber);
    // Keep the retired value out of source searches as well as customer copy.
    expect(legalSummary).not.toContain('515' + '865242');
  });

  it.each(CODES.filter((code) => code !== 'he'))('keeps Hebrew letters out of %s copy', (code) => {
    expect(allCopy(code).filter(([, text]) => HEBREW.test(text))).toEqual([]);
  });

  it.each(CODES.filter((code) => code !== 'ar'))('keeps Arabic letters out of %s copy', (code) => {
    expect(allCopy(code).filter(([, text]) => ARABIC.test(text))).toEqual([]);
  });

  it('recognises the interpolation placeholder styles it audits', () => {
    expect(placeholders('Hi {name}, {{ count }} seats, %s and ${total}')).toEqual(['${total}', '%s', '{name}', '{{ count }}'].sort());
  });

  it.each(CODES.filter((code) => code !== 'en'))('uses the same interpolation placeholders in %s as in English', (code) => {
    const english = new Map(stringLeaves(translations.en));
    const mismatched = stringLeaves(translations[code]).filter(
      ([path, text]) => JSON.stringify(placeholders(text)) !== JSON.stringify(placeholders(english.get(path) ?? ''))
    );
    expect(mismatched).toEqual([]);
  });

  it.each(CODES)('localizes every catalog package and add-on for %s', (code) => {
    const packages = getLocalizedPackages(code);
    const addons = getLocalizedAddons(code);
    expect(packages.map((pkg) => pkg.id)).toEqual(SIMULATOR_PACKAGES.map((pkg) => pkg.id));
    expect(addons.map((addon) => addon.id)).toEqual(FLIGHT_ADDONS.map((addon) => addon.id));
    expect(packages.filter((pkg) => !pkg.title.trim() || !pkg.description.trim() || pkg.features.length === 0)).toEqual([]);
    expect(addons.filter((addon) => !addon.name.trim() || !addon.description.trim())).toEqual([]);
  });

  it.each(CODES)('keeps catalog prices and durations identical in %s', (code) => {
    const strip = <T extends { priceIls: number; durationMinutes: number; id: string }>(items: T[]) =>
      items.map(({ id, priceIls, durationMinutes }) => ({ id, priceIls, durationMinutes }));
    expect(strip(getLocalizedPackages(code))).toEqual(strip(SIMULATOR_PACKAGES));
    expect(strip(getLocalizedAddons(code))).toEqual(strip(FLIGHT_ADDONS));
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
const isLayoutToken = (token: string) =>
  /^[a-z0-9!:/[\]._%#()-]+$/.test(token) && (/[-:[]/.test(token) || LAYOUT_WORDS.has(token));
const isDisplayText = (text: string) => text.trim().split(/\s+/).some((token) => token !== '' && !isLayoutToken(token));

function isRtlFlag(node: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(node)) return isRtlFlag(node.expression);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) return isRtlFlag(node.operand);
  if (ts.isIdentifier(node)) return node.text === 'isRTL';
  return ts.isPropertyAccessExpression(node) && node.name.text === 'isRTL';
}

/** `copy.he`, `copy['ar']` and similar: a branch that picks one language's copy by key. */
function readsLanguageKey(node: ts.Node): boolean {
  let found = false;
  walk(node, (child) => {
    if (ts.isPropertyAccessExpression(child) && (CODES as string[]).includes(child.name.text)) found = true;
    if (
      ts.isElementAccessExpression(child) &&
      ts.isStringLiteral(child.argumentExpression) &&
      (CODES as string[]).includes(child.argumentExpression.text)
    ) {
      found = true;
    }
  });
  return found;
}

/** `isRTL ? A : B` where either branch renders words or language-keyed copy instead of layout classes. */
function isRtlTextTernaries(source: ts.SourceFile): string[] {
  const found: string[] = [];
  walk(source, (node) => {
    if (ts.isConditionalExpression(node) && isRtlFlag(node.condition)) {
      const texts = [...literalTexts(node.whenTrue), ...literalTexts(node.whenFalse)];
      const choosesText = texts.some(isDisplayText) || readsLanguageKey(node.whenTrue) || readsLanguageKey(node.whenFalse);
      if (choosesText) found.push(`${location(node)} ${node.getText().replace(/\s+/g, ' ').slice(0, 80)}`);
    }
  });
  return found;
}

function countRtlTernaries(source: ts.SourceFile): number {
  let count = 0;
  walk(source, (node) => {
    if (ts.isConditionalExpression(node) && isRtlFlag(node.condition)) count += 1;
  });
  return count;
}

interface LanguageCopy {
  language: Language;
  node: ts.Node;
}

/** Copy explicitly tied to one language: `{ ar: ... }` entries and `language === 'ar' ? ... :` branches. */
function languageKeyedCopy(source: ts.SourceFile): LanguageCopy[] {
  const copy: LanguageCopy[] = [];
  const isLanguage = (value: string): value is Language => (CODES as string[]).includes(value);
  walk(source, (node) => {
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && isLanguage(node.name.text)) {
      copy.push({ language: node.name.text, node: node.initializer });
    }
    if (ts.isConditionalExpression(node)) {
      let condition: ts.Expression = node.condition;
      while (ts.isParenthesizedExpression(condition)) condition = condition.expression;
      if (
        ts.isBinaryExpression(condition) &&
        condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
        ts.isIdentifier(condition.left) &&
        condition.left.text === 'language' &&
        ts.isStringLiteral(condition.right) &&
        isLanguage(condition.right.text)
      ) {
        copy.push({ language: condition.right.text, node: node.whenTrue });
      }
    }
  });
  return copy;
}

function crossScriptViolations(copy: LanguageCopy[]): string[] {
  return copy.flatMap(({ language, node }) =>
    literalTexts(node).flatMap((text) =>
      FORBIDDEN_SCRIPTS[language]
        .filter(({ pattern }) => pattern.test(text))
        .map(({ name }) => `${location(node)} [${language}] contains ${name}: ${text.trim().slice(0, 60)}`)
    )
  );
}

describe('static source scans', () => {
  const uiSources = sourceFiles('app', 'components').map((file) => parseSource(file));
  const copySources = sourceFiles('app', 'components', 'lib').map((file) => parseSource(file));
  const synthetic = (text: string) => parseSource('synthetic.tsx', text);

  it('detects display text chosen by isRTL and ignores layout-only ternaries', () => {
    expect(isRtlTextTernaries(synthetic(`const a = isRTL ? 'חזרה' : 'Back';`))).toHaveLength(1);
    expect(isRtlTextTernaries(synthetic(`const b = <p>{isRTL ? <b>חזרה</b> : <b>Back</b>}</p>;`))).toHaveLength(1);
    expect(isRtlTextTernaries(synthetic(`const c = props.isRTL ? 'back' : 'forward';`))).toHaveLength(1);
    expect(isRtlTextTernaries(synthetic(`const f = isRTL ? COPY.he : COPY.en;`))).toHaveLength(1);
    expect(isRtlTextTernaries(synthetic(`const g = <p>{isRTL ? t['he'].back : label}</p>;`))).toHaveLength(1);
    expect(isRtlTextTernaries(synthetic(`const d = isRTL ? 'rotate-180 ml-2' : 'mr-2';`))).toEqual([]);
    expect(
      isRtlTextTernaries(synthetic(`const e = isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />;`))
    ).toEqual([]);
  });

  it('never chooses display text with an isRTL ternary in app/ or components/', () => {
    const scanned = uiSources.reduce((total, source) => total + countRtlTernaries(source), 0);
    expect(scanned).toBeGreaterThan(10);
    expect(uiSources.flatMap(isRtlTextTernaries)).toEqual([]);
  });

  it('detects copy written in the wrong script for its language', () => {
    const copy = languageKeyedCopy(
      synthetic(`const COPY = { he: 'שלום', ar: 'مرحبا (ח.פ.)', en: 'Hello' }; const x = language === 'he' ? 'مرحبا' : 'Hi';`)
    );
    expect(copy.map(({ language }) => language)).toEqual(['he', 'ar', 'en', 'he']);
    expect(crossScriptViolations(copy)).toHaveLength(2);
  });

  it('finds the language-keyed copy dictionaries and ternaries it audits', () => {
    const languages = new Set(copySources.flatMap(languageKeyedCopy).map(({ language }) => language));
    expect(copySources.flatMap(languageKeyedCopy).length).toBeGreaterThan(50);
    expect([...languages].sort()).toEqual([...CODES].sort());
  });

  // The UNIT-8 registration labels quote 'ח.פ.' in the en/ru/fr/ar legal headers of these two files.
  const UNIT_8_LABEL = /^components\/legal\/(PrivacyPolicyContentView|RulesContentView)\.tsx:\d+ \[(en|ru|fr|ar)\] contains Hebrew: .*\(ח\.פ\.\)/;

  it('keeps language-keyed copy free of foreign-script letters apart from the known UNIT-8 labels', () => {
    const violations = crossScriptViolations(copySources.flatMap(languageKeyedCopy));
    expect(violations.filter((violation) => !UNIT_8_LABEL.test(violation))).toEqual([]);
  });

  it('keeps the company-registration label in en/ru/fr/ar legal copy free of Hebrew letters (UNIT-8)', () => {
    expect(crossScriptViolations(copySources.flatMap(languageKeyedCopy)).filter((violation) => UNIT_8_LABEL.test(violation))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Member area ratchet (AGENTS.md section 5): every visible string comes from t.member
// ---------------------------------------------------------------------------

/** The member area: sign-in, dashboard, and auth context. */
const MEMBER_FILES = [
  'app/(auth)/login/page.tsx',
  'app/dashboard/layout.tsx',
  'app/dashboard/page.tsx',
  'components/dashboard/DashboardView.tsx',
  'lib/auth/auth-context.tsx',
];

/** JSX attributes whose value a visitor reads or a screen reader announces. */
const DISPLAY_ATTRIBUTES = new Set([
  'placeholder',
  'aria-label',
  'aria-description',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'title',
  'alt',
  'label',
]);

/**
 * Literal text that reads the same in every language and may therefore be written in member JSX.
 * Anything else with a letter in it belongs in `member` in lib/i18n/translations.ts.
 */
const LANGUAGE_NEUTRAL_TEXT = [
  // Brand names stay in Latin script in every language.
  'Sim Dream',
  'SimDream',
  'Boeing',
  'Google',
  'Facebook',
  'Apple',
  'Stripe',
  // Left-to-right telemetry and identifier samples (AGENTS.md section 5.3).
  'IST', // time-zone suffix of a slot range, e.g. "11:15–12:15 IST"
  'pilot@example.com', // address-format sample in the dir="ltr" email field
];

const HTML_ENTITY = /&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/gi;
const LETTER = /\p{L}/u;

/** Whether rendered literal text still holds a letter once entities and language-neutral text are removed. */
function isHardCodedDisplayText(text: string): boolean {
  let remainder = text.replace(HTML_ENTITY, ' ');
  for (const neutral of LANGUAGE_NEUTRAL_TEXT) remainder = remainder.split(neutral).join(' ');
  return LETTER.test(remainder);
}

/**
 * Literal pieces of the value an expression renders: through parentheses, both ternary branches,
 * the right side of `&&` and both sides of `||` / `??`. Literals passed to calls (such as the
 * `'{count}'` token in `copy.x.replace('{count}', n)`) are arguments, not rendered text.
 */
function renderedLiterals(node: ts.Expression): ts.LiteralLikeNode[] {
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) {
    return renderedLiterals(node.expression);
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node];
  if (ts.isTemplateExpression(node)) return [node.head, ...node.templateSpans.map((span) => span.literal)];
  if (ts.isConditionalExpression(node)) return [...renderedLiterals(node.whenTrue), ...renderedLiterals(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind;
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return renderedLiterals(node.right);
    if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) {
      return [...renderedLiterals(node.left), ...renderedLiterals(node.right)];
    }
  }
  return [];
}

interface DisplaySite {
  node: ts.Node;
  /** Literal text this site renders; empty when it renders only dictionary lookups or variables. */
  texts: string[];
}

/** Every place JSX renders text: JSX text, `{expression}` children and display attributes. */
function displaySites(source: ts.SourceFile): DisplaySite[] {
  const sites: DisplaySite[] = [];
  const textsOf = (literals: ts.LiteralLikeNode[]) => literals.map((literal) => literal.text);
  walk(source, (node) => {
    if (ts.isJsxText(node) && !node.containsOnlyTriviaWhiteSpaces) {
      sites.push({ node, texts: [node.text] });
    } else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      sites.push({ node, texts: textsOf(renderedLiterals(node.expression)) });
    } else if (ts.isJsxAttribute(node) && DISPLAY_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const { initializer } = node;
      const literals = ts.isStringLiteral(initializer)
        ? [initializer]
        : ts.isJsxExpression(initializer) && initializer.expression
        ? renderedLiterals(initializer.expression)
        : [];
      sites.push({ node, texts: textsOf(literals) });
    }
  });
  return sites;
}

function hardCodedDisplayText(source: ts.SourceFile): string[] {
  return displaySites(source).flatMap(({ node, texts }) =>
    texts.filter(isHardCodedDisplayText).map((text) => `${location(node)} ${JSON.stringify(text.replace(/\s+/g, ' ').trim())}`)
  );
}

describe('member area localization ratchet', () => {
  const synthetic = (text: string) => parseSource('synthetic.tsx', text);
  const memberSources = MEMBER_FILES.map((file) => parseSource(path.join(REPO_ROOT, file)));

  it('detects hard-coded display text and allows dictionary lookups, brands and LTR telemetry', () => {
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
    expect(violations.map((violation) => violation.replace(/^synthetic\.tsx:\d+ /, ''))).toEqual([
      '"Member Flight Deck Login"',
      '"Your name"',
      '"Email"',
      '"Fallback"',
      '"Loading…"',
      '"min"',
      '"Guest"',
      '"Continue with Google"',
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
    // Guard against a vacuous pass: the scan must reach the member JSX it audits.
    const sites = memberSources.flatMap(displaySites);
    expect(sites.length).toBeGreaterThan(50);
    expect(memberSources.flatMap(hardCodedDisplayText)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Linguistic quality, Hebrew prefix-hyphen & truthfulness guards
// (distilled from .agents/skills/simdream-copy-i18n)
// ---------------------------------------------------------------------------

/**
 * Matches an unhyphenated single-letter Hebrew prefix (ב/ל/מ/ה/כ/ו/ש) stuck directly onto
 * an ASCII uppercase acronym or digit (e.g. `ב737`, `הILS`, `ל90` instead of `ב-737`, `ה-ILS`, `ל-90`).
 */
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;

/** High-confidence AI-slop clichés and machine-translated aviation errors banned per locale. */
const BANNED_COPY_PHRASES: Readonly<Partial<Record<Language, readonly RegExp[]>>> = {
  he: [
    /לפרוש כנפיים אל עבר האופק/,
    /בעידן של היום/,
    /מושב הנהג/,
  ],
  en: [
    /\bunleash your dreams\b/i,
    /\bembark on an unforgettable journey\b/i,
    /\bgame-changer\b/i,
    /\bdriver['’]s seat\b/i,
  ],
  ru: [
    /погрузитесь в незабываемую атмосферу/i,
    /водительское кресло/i,
  ],
  fr: [
    /siège (?:du )?conducteur/i,
    /embarquez pour un voyage inoubliable/i,
  ],
  ar: [
    /مقعد السائق/,
    /انطلق في رحلة لا تُنسى/,
    /علاج الخوف من الطيران/,
    /مقابض الوقود/,
  ],
  es: [
    /asiento del conductor/i,
    /embárcate en un viaje inolvidable/i,
  ],
  de: [
    /\bfahrersitz\b/i,
    /tauchen sie ein in ein unvergessliches erlebnis/i,
  ],
};

/** Affirmative false promises banned in customer-facing copy (AGENTS.md §2 & brand-context.md). */
const FORBIDDEN_AFFIRMATIVE_CLAIMS: readonly RegExp[] = [
  /\bcounts? toward(?:s)? (?:your )?pilot licen[cs]e\b/i,
  /\bofficial logbook stamp\b/i,
  /\bguaranteed (?:cure|airline job|pass)\b/i,
  /ריפוי מובטח/,
  /חותמת לוגבוק/,
  /רשיון טיס מובטח/,
];

/** Eastern Arabic-Indic digits (٠-٩) banned in Arabic UI copy (must use Western Latin 0-9 / ar-u-nu-latn). */
const EASTERN_ARABIC_DIGITS = /[٠-٩]/;

function findUnhyphenatedHebrewPrefixes(text: string): string[] {
  const matches: string[] = [];
  for (const match of text.matchAll(UNHYPHENATED_HEBREW_PREFIX)) {
    matches.push(match[0].trim());
  }
  return matches;
}

describe('linguistic quality, Hebrew prefix-hyphen, and truthfulness guards', () => {
  it('detects unhyphenated Hebrew prefixes before Latin codes/digits while allowing hyphenated forms', () => {
    expect(findUnhyphenatedHebrewPrefixes('טיסה ב737 MAX או בILS ל90 דקות מ₪450')).toEqual(['ב', 'ב', 'ל', 'מ']);
    expect(findUnhyphenatedHebrewPrefixes('טיסה ב-737 MAX או ב-ILS ל-90 דקות מ-₪450')).toEqual([]);
  });

  it('keeps Hebrew dictionary and catalog copy free of unhyphenated prefixes before Latin codes or digits', () => {
    const violations = allCopy('he')
      .map(([keyPath, text]) => ({ keyPath, hits: findUnhyphenatedHebrewPrefixes(text), text }))
      .filter(({ hits }) => hits.length > 0)
      .map(({ keyPath, hits, text }) => `${keyPath}: unhyphenated prefix [${hits.join(', ')}] in ${JSON.stringify(text)}`);
    expect(violations).toEqual([]);
  });

  it.each(CODES)('keeps %s dictionary and catalog copy free of banned AI-slop and mistranslated aviation terms', (code) => {
    const patterns = BANNED_COPY_PHRASES[code] ?? [];
    const violations = allCopy(code).flatMap(([keyPath, text]) =>
      patterns
        .filter((pattern) => pattern.test(text))
        .map((pattern) => `${keyPath}: matched ${pattern} in ${JSON.stringify(text)}`)
    );
    expect(violations).toEqual([]);
  });

  it.each(CODES)('keeps %s dictionary and catalog copy free of forbidden affirmative claims', (code) => {
    const violations = allCopy(code).flatMap(([keyPath, text]) =>
      FORBIDDEN_AFFIRMATIVE_CLAIMS
        .filter((pattern) => pattern.test(text))
        .map((pattern) => `${keyPath}: matched ${pattern} in ${JSON.stringify(text)}`)
    );
    expect(violations).toEqual([]);
  });

  it('uses Western Latin digits (0-9) instead of Eastern Arabic-Indic digits in Arabic copy', () => {
    const violations = allCopy('ar')
      .filter(([, text]) => EASTERN_ARABIC_DIGITS.test(text))
      .map(([keyPath, text]) => `${keyPath}: Eastern Arabic-Indic digit in ${JSON.stringify(text)}`);
    expect(violations).toEqual([]);
  });

  it('keeps public/data/i18n/<lang>.json in exact parity with getServerLocaleBundle for all 7 languages', () => {
    for (const { code } of LANGUAGES) {
      const fileJson = JSON.parse(
        readFileSync(path.join(REPO_ROOT, 'public/data/i18n', `${code}.json`), 'utf8')
      );
      expect(fileJson).toEqual(getServerLocaleBundle(code));
    }
  });

  it('keeps public/data/i18n/ns/<namespace>/<lang>.json in exact parity with NAMESPACE_REGISTRY for all namespaces and languages', () => {
    for (const namespace of COPY_NAMESPACES) {
      for (const { code } of LANGUAGES) {
        const fileJson = JSON.parse(
          readFileSync(path.join(REPO_ROOT, 'public/data/i18n/ns', namespace, `${code}.json`), 'utf8')
        );
        expect(fileJson, `public/data/i18n/ns/${namespace}/${code}.json`).toEqual(
          resolveNamespaceCopy(namespace, code)
        );
      }
    }
  });

  it.each(CODES)('keeps %s voucher copy free of retired Stripe claims', (code) => {
    const voucherStrings = stringLeaves(translations[code].vouchers, 'vouchers');
    expect(voucherStrings.filter(([, text]) => /\bstripe\b/i.test(text))).toEqual([]);
  });

  it('localizes facility status headline/subline and contact route presets for Spanish (es) and German (de)', () => {
    const sample: LiveFacilityStatus = {
      isOpen: true,
      israelTimeFormatted: '14:00',
      currentDayRange: '09:00 – 24:00',
      statusHeadlineEn: 'OPEN NOW',
      statusSublineEn: 'Tel Aviv Time: 14:00 IST',
      statusHeadlineHe: 'פתוח כעת',
      statusSublineHe: 'שעון תל אביב: 14:00',
    };
    for (const lang of ['es', 'de'] as const) {
      const headline = formatFacilityStatusHeadline(sample, lang);
      const subline = formatFacilityStatusSubline(sample, lang);
      expect(headline.trim()).not.toBe('');
      expect(headline).not.toBe(sample.statusHeadlineEn);
      expect(subline.trim()).not.toBe('');
      expect(subline).not.toBe(sample.statusSublineEn);
    }

    for (const preset of ROUTE_ORIGIN_PRESETS) {
      expect(PRESET_LOCALIZATIONS[preset.id]?.es).toBeDefined();
      expect(PRESET_LOCALIZATIONS[preset.id]?.de).toBeDefined();
      for (const lang of ['es', 'de'] as const) {
        expect(getPresetLabel(preset, lang)).not.toBe(preset.labelEn);
        expect(getPresetSteps(preset, lang, 'transit')).not.toBe(preset.transitStepsEn);
        expect(getPresetSteps(preset, lang, 'driving')).not.toBe(preset.drivingStepsEn);
      }
    }
  });

  it('ships idiomatic Spanish (es) across all localized copy tables without falling back to English', () => {
    expect(PRO_COPY.es.heroTitle).not.toBe(PRO_COPY.en.heroTitle);
    expect(ABOUT_COPY.es.heroTitle).not.toBe(ABOUT_COPY.en.heroTitle);
    expect(STOREFRONT_CALENDAR_COPY.es.departureTitle).not.toBe(STOREFRONT_CALENDAR_COPY.en.departureTitle);
    expect(STOREFRONT_ADDON_COPY.es.selectedPlanTitle).not.toBe(STOREFRONT_ADDON_COPY.en.selectedPlanTitle);
    expect(SUBSCRIPTION_SECTION_COPY.es.title).not.toBe(SUBSCRIPTION_SECTION_COPY.en.title);
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(pass.copy.es.title).not.toBe(pass.copy.en.title);
      expect(pass.copy.es.curriculum).toHaveLength(pass.copy.en.curriculum.length);
    }
    expect(SUBSCRIPTION_PAGE_COPY.es.heroTitle).not.toBe(SUBSCRIPTION_PAGE_COPY.en.heroTitle);
    expect(EXPERIENCE_ROUTES_COPY.es.title).not.toBe(EXPERIENCE_ROUTES_COPY.en.title);
    for (const route of WORLD_ROUTES) {
      expect(route.copy.es.title).not.toBe(route.copy.en.title);
      expect(route.copy.es.airports).toHaveLength(route.airports.length);
    }
    for (const adventure of ADVENTURES) {
      expect(adventure.copy.es.title).not.toBe(adventure.copy.en.title);
    }
    expect(WIX_SUBSCRIPTION_BOOKING_COPY.es.title).not.toBe(WIX_SUBSCRIPTION_BOOKING_COPY.en.title);
  });

  it('provides non-empty, script-clean scheduler package badges, identities, and step-1 formatters across all 7 locales', () => {
    for (const lang of CODES) {
      for (const [duration, category] of [
        [30, 'recreational'],
        [45, 'recreational'],
        [60, 'recreational'],
        [90, 'recreational'],
        [120, 'recreational'],
        [75, 'recreational'],
        [60, 'training'],
        [90, 'fear_of_flying'],
      ] as const) {
        const badge = getPackageFormulaBadge(duration, category, lang);
        expect(badge.text.trim(), `badge.${lang}.${category}.${duration}`).not.toBe('');
        expect(badge.cls).toContain('border-');
      }

      for (const pkg of SIMULATOR_PACKAGES) {
        const id = getPackageIdentity(pkg.id, lang, pkg.title);
        expect(id.name.trim(), `identity.${lang}.${pkg.id}`).not.toBe('');
        expect(id.hook.trim(), `hook.${lang}.${pkg.id}`).not.toBe('');
      }

      const step1 = SCHEDULER_STEP1_COPY[lang];
      const formatted = [
        ...[0, 1, 2, 5, 12, 21, 100].map((n) => step1.formatAvailableCount(n)),
        step1.tryMission('Mission', 60),
        step1.guestsIncluded(1),
        step1.guestsIncluded(2),
        step1.includedInTier(90),
        step1.saveBadge('₪290'),
        step1.minutesShort(90),
      ];
      for (const text of formatted) {
        expect(text.trim(), `step1.${lang}`).not.toBe('');
        for (const { pattern } of FORBIDDEN_SCRIPTS[lang]) {
          expect(text, `step1.${lang}`).not.toMatch(pattern);
        }
      }
    }

    // Safe fallbacks for unknown package IDs and unknown locales
    expect(getPackageFormulaBadge(75, 'recreational', 'xx' as Language).text).toContain('75m');
    expect(getPackageIdentity('pkg-unknown', 'en', 'Custom Charter')).toEqual({ name: 'Custom Charter', hook: '' });
    expect(getPackageIdentity('pkg-unknown', 'xx' as Language)).toEqual({ name: 'pkg-unknown', hook: '' });
  });

  it('enforces owner hardware, deliverable, clinical, Stripe, jumpseat, age 10+, and SEO invariants across all 7 locales', () => {
    for (const lang of CODES) {
      const t = translations[lang];
      // Retired Stripe provider never appears in booking checkout security notices
      expect(t.booking.secureNotice, `${lang}.booking.secureNotice`).not.toMatch(/\bstripe\b/i);
      // Physical deliverables removed (no signed flight certificates, no take-home workbook/audio)
      expect(t.workshops.mod1Points.join(' '), `${lang}.workshops.mod1Points`).not.toMatch(/certificate|תעוד|сертификат|certificat|شهادة|certificado|zertifikat/i);
      expect(t.packages['pkg-fear-of-flying-90'].features.join(' '), `${lang}.fof.features`).not.toMatch(/workbook|audio|חוברת|אודיו|рабоч.*тетрад|аудио|cahier|كراس|cuaderno|arbeitsbuch/i);
      expect(FEAR_COPY[lang].steps.map((s) => s.desc).join(' '), `FEAR_COPY.${lang}`).not.toMatch(/workbook|relaxation audio|חוברת|אודיו|тетрад|аудио|cahier|كراس|cuaderno|arbeitsbuch/i);
      // Motorized control loading removed everywhere
      expect(BOOKING_BLUEPRINT_COPY[lang].handsOnDesc(60), `blueprint.${lang}`).not.toMatch(/control[- ]loading|הגאים ממונעים|моторизованн.*управлен/i);
      expect(ABOUT_COPY[lang].specsControlsDesc, `about.specsControlsDesc.${lang}`).not.toMatch(/control[- ]loading|משוב עומס|загрузк.*усили|retour d['’]effort|محاكاة الأحمال|carga dinámica|Steuerkraft/i);
      expect(PRO_COPY[lang].techSpecsControlsDesc, `pro.techSpecsControlsDesc.${lang}`).not.toMatch(/control[- ]loading|משוב עומס|загрузк.*усили|retour d['’]effort|محاكاة الأحمال|carga dinámica|Steuerkraft/i);
      const homeText = JSON.stringify([t.hero, t.whyUs, t.routeGate, t.howItWorks, t.experiences]);
      expect(homeText, `Home ${lang} must not mention control loading`).not.toMatch(/control[- ]loading|עומס בקרה|загрузк.*орган/i);
      // Minimum age (10+) stays on /about & /rules only — never on Home hero or footer mission blurb
      const homeAndFooterLead = `${t.hero.badge} ${t.hero.subtitle} ${t.footer.missionDesc}`;
      expect(homeAndFooterLead, `Home/footer ${lang} must not mention min age 10+`).not.toMatch(/מגיל 10|גיל מינימלי|ages?\s*10|10\+|с 10 лет|dès 10 ans|من عمر 10|desde 10 años|ab 10 Jahren|mindestalter/i);
      // Every flight package includes at least 2 free cockpit jumpseats (never 1)
      expect(SIMULATOR_PACKAGES.every((p) => p.guestSeats >= 2)).toBe(true);
      expect(t.packages['pkg-discovery-30'].features.join(' '), `pkg-discovery-30.${lang} jumpseats`).not.toMatch(/\b1\s+(?:guest|invit|гост|gast)|אורח אחד|مرافق واحد/i);
      // Misleading Ben Gurion (LLBG) facility address removed from booking step 2 & confirmation badge
      expect(t.booking.step2Subtitle, `${lang}.booking.step2Subtitle`).not.toContain('LLBG');
      expect(t.bookingSuccess.manifestBadge, `${lang}.bookingSuccess.manifestBadge`).not.toContain('LLBG');
    }
    // Non-clinical wording & pure-English SEO metadata guards
    expect(ABOUT_COPY.ru.audienceProfiles.map((p) => p.desc).join(' ')).not.toMatch(/терапевтич/i);
    expect(ABOUT_COPY.ar.audienceProfiles.map((p) => p.desc).join(' ')).not.toContain('علاجية');
    expect(translations.he.contact.subtitle).not.toContain('טיפול');
    expect(PAGE_SEO_DEFINITIONS.experiences.description).not.toMatch(/therapy/i);
    for (const [key, def] of Object.entries(PAGE_SEO_DEFINITIONS)) {
      expect(def.title, `SEO title ${key} must not leak Hebrew script`).not.toMatch(HEBREW);
    }
    expect(PAGE_SEO_DEFINITIONS.rules.description).not.toMatch(HEBREW);
    // Catalog workbook/audio guard
    const fofPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90');
    expect(fofPkg?.features.join(' ')).not.toMatch(/workbook|relaxation audio/i);
  });

  it('never exposes the internal Wix platform name in customer-facing copy outside /privacy-policy', () => {
    const WIX_WORD = /\bwix\b|וויקס|ויקס|викс|ويكس/i;
    const violations: string[] = [];

    for (const lang of CODES) {
      for (const [keyPath, value] of stringLeaves(translations[lang])) {
        if (WIX_WORD.test(value)) violations.push(`translations.${lang}.${keyPath}: ${JSON.stringify(value)}`);
      }
      for (const [keyPath, value] of stringLeaves(WIX_SUBSCRIPTION_BOOKING_COPY[lang])) {
        if (WIX_WORD.test(value)) violations.push(`wix-subscription-booking-copy.${lang}.${keyPath}: ${JSON.stringify(value)}`);
      }
      for (const namespace of COPY_NAMESPACES) {
        for (const [keyPath, value] of stringLeaves(resolveNamespaceCopy(namespace, lang))) {
          if (WIX_WORD.test(value)) violations.push(`ns.${namespace}.${lang}.${keyPath}: ${JSON.stringify(value)}`);
        }
      }
    }

    const localizedCopyDirs = [
      'lib/loyalty/copy',
      'lib/loyalty/member-copy',
      'lib/refund/copy',
      'lib/legal/content',
    ];
    for (const dir of localizedCopyDirs) {
      for (const file of sourceFiles(dir)) {
        const rel = path.relative(REPO_ROOT, file);
        if (rel.startsWith('lib/legal/content/privacy.')) continue; // Mandatory hosting/sub-processor disclosure in /privacy-policy.
        const source = parseSource(file);
        for (const text of literalTexts(source)) {
          if (WIX_WORD.test(text)) violations.push(`${rel}: ${JSON.stringify(text)}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
