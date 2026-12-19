import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { localizeAddonsWithBundle, localizePackagesWithBundle } from '@/lib/i18n/locale-bundle';
import {
  MISSION_ADDONS_TRANSLATIONS,
  PROMO_45_TRANSLATIONS,
  translations,
  type Language,
} from '@/lib/i18n/translations';

export const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

export const HEBREW_RE = /[\u0590-\u05FF]/;
export const ARABIC_RE = /[\u0600-\u06FF]/;
export const EASTERN_ARABIC_DIGITS_RE = /[\u0660-\u0669]/;
export const WIX_WORD_RE = /\bwix\b|וויקס|ויקס|викс|ويكس/i;
export const UNHYPHENATED_HEBREW_PREFIX_RE = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;

const BOTH_RTL_SCRIPTS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'Hebrew', pattern: HEBREW_RE },
  { name: 'Arabic', pattern: ARABIC_RE },
];

/** Scripts that must never leak into each language's copy (AGENTS.md §2). */
export const FORBIDDEN_SCRIPTS: Record<Language, Array<{ name: string; pattern: RegExp }>> = {
  he: [{ name: 'Arabic', pattern: ARABIC_RE }],
  ar: [{ name: 'Hebrew', pattern: HEBREW_RE }],
  en: BOTH_RTL_SCRIPTS,
  ru: BOTH_RTL_SCRIPTS,
  fr: BOTH_RTL_SCRIPTS,
  es: BOTH_RTL_SCRIPTS,
  de: BOTH_RTL_SCRIPTS,
};

/** Every string leaf of a value, with its dot/bracket path. */
export function stringLeaves(
  value: unknown,
  path = '',
  onFunction?: (fn: (...args: never[]) => unknown) => string
): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function' && onFunction) {
    return [[path, onFunction(value as (...args: never[]) => unknown)]];
  }
  if (Array.isArray(value)) {
    return value.flatMap((child, index) => stringLeaves(child, `${path}[${index}]`, onFunction));
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      stringLeaves(child, path ? `${path}.${key}` : key, onFunction)
    );
  }
  return [];
}

export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');

export function renderInLanguage(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

type Shape = string | Shape[] | { [key: string]: Shape };

/** Structural key/type tree of a localized copy object for cross-locale parity checks. */
export function shapeOf(value: unknown): Shape {
  if (Array.isArray(value)) return value.map(shapeOf);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, shapeOf(v)])
    );
  }
  return typeof value;
}

const bundleFor = (lang: Language) => ({
  t: translations[lang] || translations.en,
  promo45: PROMO_45_TRANSLATIONS[lang] || PROMO_45_TRANSLATIONS.en,
  missionAddons: MISSION_ADDONS_TRANSLATIONS[lang] || MISSION_ADDONS_TRANSLATIONS.en,
});

export function getLocalizedPackages(lang: Language) {
  return localizePackagesWithBundle(bundleFor(lang));
}

export function getLocalizedAddons(lang: Language) {
  return localizeAddonsWithBundle(bundleFor(lang));
}
