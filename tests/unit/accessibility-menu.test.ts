import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { AccessibilityMenu, AccessibilitySettingsButton } from '@/components/layout/accessibility';
import { ACCESSIBILITY_MENU_COPY } from '@/lib/accessibility/menu-copy';
import {
  DEFAULT_A11Y_PREFS,
  applyA11yPrefsToDocument,
  countActiveA11yPrefs,
  isDefaultA11yPrefs,
  parseA11yPrefs,
} from '@/lib/accessibility/preferences';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { renderInLanguage } from './_support/i18n-helpers';
import { REPO_ROOT } from './_support/source';

const GLOBALS_CSS = readFileSync(path.join(REPO_ROOT, 'app/globals.css'), 'utf8');

function fakeRoot() {
  const attrs = new Map<string, string>();
  return {
    attrs,
    setAttribute: (k: string, v: string) => { attrs.set(k, v); },
    removeAttribute: (k: string) => { attrs.delete(k); },
  } as unknown as HTMLElement & { attrs: Map<string, string> };
}

describe('accessibility preferences state & DOM mapping', () => {
  it('defaults safely on null, invalid JSON, non-object JSON, and unknown values', () => {
    expect(parseA11yPrefs(null)).toEqual(DEFAULT_A11Y_PREFS);
    expect(parseA11yPrefs('{bad-json')).toEqual(DEFAULT_A11Y_PREFS);
    expect(parseA11yPrefs('"string"')).toEqual(DEFAULT_A11Y_PREFS);
    expect(parseA11yPrefs(JSON.stringify({ textScale: 'xxl', contrast: 'neon', reduceMotion: 'yes' }))).toEqual(
      DEFAULT_A11Y_PREFS
    );
    expect(isDefaultA11yPrefs(DEFAULT_A11Y_PREFS)).toBe(true);
    expect(countActiveA11yPrefs(DEFAULT_A11Y_PREFS)).toBe(0);
  });

  it('parses valid preferences, counts active settings, and toggles exact data-a11y-* attributes', () => {
    const prefs = parseA11yPrefs(
      JSON.stringify({
        textScale: 'xl',
        contrast: 'high',
        reduceMotion: true,
        underlineLinks: true,
        readableSpacing: false,
        focusHighlight: true,
      })
    );
    expect(isDefaultA11yPrefs(prefs)).toBe(false);
    expect(countActiveA11yPrefs(prefs)).toBe(5);

    const root = fakeRoot();
    applyA11yPrefsToDocument(prefs, root);
    expect(Object.fromEntries(root.attrs.entries())).toEqual({
      'data-a11y-text': 'xl',
      'data-a11y-contrast': 'high',
      'data-a11y-motion': 'reduce',
      'data-a11y-links': 'underline',
      'data-a11y-focus': 'strong',
    });

    applyA11yPrefsToDocument({ ...DEFAULT_A11Y_PREFS }, root);
    expect(root.attrs.size).toBe(0);
  });
});

describe('accessibility menu 7-locale copy & markup contracts', () => {
  it('covers all 7 locales with zero Wix leaks, zero mixed HE/AR scripts, and Western Latin digits', () => {
    for (const lang of LANGUAGE_CODES) {
      const copy = ACCESSIBILITY_MENU_COPY[lang];
      const allText = [
        copy.regionLabel,
        copy.buttonLabel,
        copy.footerButtonLabel,
        copy.dialogTitle,
        copy.dialogSubtitle,
        copy.close,
        copy.textSizeLabel,
        copy.textSizeOptions.md,
        copy.textSizeOptions.lg,
        copy.textSizeOptions.xl,
        copy.contrastLabel,
        copy.contrastDesc,
        copy.reduceMotionLabel,
        copy.reduceMotionDesc,
        copy.underlineLinksLabel,
        copy.underlineLinksDesc,
        copy.readableSpacingLabel,
        copy.readableSpacingDesc,
        copy.focusHighlightLabel,
        copy.focusHighlightDesc,
        copy.on,
        copy.off,
        copy.reset,
        copy.statementLink,
      ].join('\n');
      expect(allText, `${lang} non-empty`).toBeTruthy();
      expect(allText, `${lang} no Wix`).not.toMatch(/\bwix\b/i);
      expect(allText, `${lang} no Eastern Arabic digits`).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
      if (lang === 'he') expect(allText).not.toMatch(/[\u0600-\u06FF]/);
      if (lang === 'ar') expect(allText).not.toMatch(/[\u0590-\u05FF]/);
      expect(copy.textSizeOptions.md).toContain('100%');
      expect(copy.textSizeOptions.lg).toContain('115%');
      expect(copy.textSizeOptions.xl).toContain('130%');
    }
  });

  it('renders an accessible launcher region, ARIA attributes, and footer trigger', () => {
    const heHtml = renderInLanguage('he', React.createElement(AccessibilityMenu));
    expect(heHtml).toContain('data-a11y-launcher');
    expect(heHtml).toContain(`aria-label="${ACCESSIBILITY_MENU_COPY.he.regionLabel}"`);
    expect(heHtml).toContain(`aria-label="${ACCESSIBILITY_MENU_COPY.he.buttonLabel}"`);
    expect(heHtml).toContain('aria-expanded="false"');
    expect(heHtml).toContain('aria-haspopup="dialog"');
    expect(heHtml).toContain('print:hidden');
    expect(heHtml).toContain('--booking-sticky-bar-offset');
    expect(heHtml).toContain('--consent-banner-offset');
    expect(heHtml).not.toContain('data-a11y-dialog');

    const footerHtml = renderInLanguage('en', React.createElement(AccessibilitySettingsButton));
    expect(footerHtml).toContain('data-a11y-settings-link');
    expect(footerHtml).toContain(ACCESSIBILITY_MENU_COPY.en.footerButtonLabel);
  });

  it('defines all CSS data-a11y-* hooks with Arabic letter-spacing guard', () => {
    for (const selector of [
      'html[data-a11y-text="lg"]',
      'html[data-a11y-text="xl"]',
      'html[data-a11y-motion="reduce"]',
      'html[data-a11y-links="underline"]',
      'html[data-a11y-spacing="wide"]:not([lang="ar"]) body',
      'html[data-a11y-focus="strong"]',
      'html[data-ui="brand"][data-a11y-contrast="high"]',
      'html[data-ui="cockpit"][data-a11y-contrast="high"]',
    ]) {
      expect(GLOBALS_CSS, selector).toContain(selector);
    }
  });
});
