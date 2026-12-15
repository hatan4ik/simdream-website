import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';

export const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

export const HEBREW_RE = /[\u0590-\u05FF]/;
export const ARABIC_RE = /[\u0600-\u06FF]/;
export const EASTERN_ARABIC_DIGITS_RE = /[\u0660-\u0669]/;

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
