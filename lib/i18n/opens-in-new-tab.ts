import type { Language } from './languages';

/** Screen-reader hint appended to links that open in a new tab (`target="_blank"`). */
export const OPENS_IN_NEW_TAB_LABELS: Readonly<Record<Language, string>> = {
  he: 'נפתח בלשונית חדשה',
  en: 'opens in a new tab',
  ru: 'откроется в новой вкладке',
  fr: 's’ouvre dans un nouvel onglet',
  ar: 'يفتح في علامة تبويب جديدة',
  es: 'se abre en una nueva pestaña',
  de: 'öffnet in einem neuen Tab',
};
