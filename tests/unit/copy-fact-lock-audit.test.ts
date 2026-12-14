import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ABOUT_COPY } from '@/components/about/about-copy';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { HERO_SPOTLIGHT_PRIMARY_TEMPLATES } from '@/components/home/home-hero-spotlight-copy-primary';
import { HERO_SPOTLIGHT_SECONDARY_TEMPLATES } from '@/components/home/home-hero-spotlight-copy-secondary';
import { HOME_READOUTS_COPY } from '@/components/home/home-readouts-copy';
import { HOME_READOUTS_NAMESPACE_COPY_HE } from '@/components/home/home-readouts-he';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { translations, type Language } from '@/lib/i18n/translations';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import { SEO_COPY_DE } from '@/lib/seo/locales/de';
import { REPO_ROOT } from './_support/source';

const ALL_LANGS: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

const SPOTLIGHT_ALL = {
  ...HERO_SPOTLIGHT_PRIMARY_TEMPLATES,
  ...HERO_SPOTLIGHT_SECONDARY_TEMPLATES,
};

function leafValues(obj: unknown, prefix = ''): Array<[string, string]> {
  if (typeof obj === 'string') return [[prefix, obj]];
  if (Array.isArray(obj)) return obj.flatMap((item, idx) => leafValues(item, `${prefix}[${idx}]`));
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => leafValues(v, prefix ? `${prefix}.${k}` : k));
  }
  return [];
}

/**
 * Keys whose Spanish values are legitimately identical to English (proper nouns,
 * international abbreviations, email addresses, or universal brand names).
 */
const ALLOWED_ES_EN_IDENTICAL = new Set([
  'contact.addressLine1',
  'contact.addressLine2',
  'workshops.companyPlaceholder',
  'member.dashboard.durationMinutes',
]);

describe('7-locale fact-lock, Spanish completeness & prestige copy guards', () => {
  it('ships complete Spanish translations for footer, bookingSuccess, workshops, contact, and member with zero English fallback', () => {
    const sections = ['footer', 'bookingSuccess', 'workshops', 'contact', 'member'] as const;
    const untranslated: string[] = [];

    for (const section of sections) {
      const enLeaves = new Map(leafValues(translations.en[section], section));
      for (const [key, esValue] of leafValues(translations.es[section], section)) {
        if (ALLOWED_ES_EN_IDENTICAL.has(key)) continue;
        const enValue = enLeaves.get(key);
        if (enValue === esValue) {
          untranslated.push(`${key}: ${JSON.stringify(esValue)}`);
        }
      }
    }

    expect(untranslated).toEqual([]);
    expect(translations.es.packages['pkg-discovery-30'].badge).not.toContain('Discovery');
    expect(translations.es.footer.rulesPoint1).toContain('Reg. N.º 516651031');
    expect(translations.es.footer.rulesPoint1).not.toContain('ח.פ.');
  });

  it('keeps Hero Spotlight Slide 8 aligned to 12-month gift validity (never claiming Never Expires)', () => {
    const NEVER_EXPIRES =
      /never expires|ללא תפוגה|без срока|sans expiration|بلا انتهاء|sin caducidad|ohne verfall/i;

    for (const lang of ALL_LANGS) {
      const slide = SPOTLIGHT_ALL[lang]['gifts-vouchers'];
      const combined = `${slide.tag} ${slide.headline} ${slide.subline}`;
      expect(combined, `Slide 8 (${lang})`).not.toMatch(NEVER_EXPIRES);
      expect(slide.tag, `Slide 8 tag (${lang}) mentions 12 months`).toContain('12');
    }
  });

  it('removes stale (60m & 90m) jumpseat restrictions from vouchers.observersIncluded across all 7 locales', () => {
    const STALE_RESTRICTION = /\(60.*90|60\s*(?:&|ו-|и|و|y|m)\s*90/i;
    for (const lang of ALL_LANGS) {
      expect(translations[lang].vouchers.observersIncluded, lang).not.toMatch(STALE_RESTRICTION);
    }
  });

  it('keeps HaShalom Train Station walking time at 9 minutes (not 8) in about-copy across all 7 locales', () => {
    for (const lang of ALL_LANGS) {
      expect(ABOUT_COPY[lang].locDesc, `ABOUT_COPY.${lang}.locDesc`).toContain('9');
      expect(ABOUT_COPY[lang].locDesc, `ABOUT_COPY.${lang}.locDesc`).not.toMatch(/(?:^|[\s\-ו])8\b/);
    }
  });

  it('keeps Fear of Flying duration aligned to a 60-minute total session (15m conversation + 45m cockpit)', () => {
    const fofPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90');
    expect(fofPkg?.description).not.toContain('45–60');
    expect(fofPkg?.description).toContain('45 minutes');
    for (const lang of ALL_LANGS) {
      expect(FEAR_COPY[lang].minutes, `FEAR_COPY.${lang}.minutes`).toContain('{count}');
      expect(FEAR_COPY[lang].minutes, `FEAR_COPY.${lang}.minutes`).toContain('45');
    }
  });

  it('accurately attributes motorized hardware on Home readouts to autothrottles (never flight controls)', () => {
    for (const lang of ALL_LANGS) {
      const controlsReadout = HOME_READOUTS_COPY[lang].experiences[1];
      expect(controlsReadout.label, `HOME_READOUTS_COPY.${lang}`).not.toMatch(
        /flight controls|^הגאים$|органы управления|commandes de vol|أدوات التحكم|mandos de vuelo|^steuerung$/i
      );
    }
    expect(HOME_READOUTS_NAMESPACE_COPY_HE.readouts.experiences[1]).toEqual(HOME_READOUTS_COPY.he.experiences[1]);
  });

  it('keeps lib/seo/llms-txt.ts free of Hebrew ח.פ. and lib/seo/locales/de.ts free of soft hyphens', () => {
    const llmsSource = readFileSync(path.join(REPO_ROOT, 'lib/seo/llms-txt.ts'), 'utf8');
    expect(llmsSource).not.toContain('ח.פ.');
    expect(buildLlmsTxt()).not.toContain('ח.פ.');

    const deSeoRaw = JSON.stringify(SEO_COPY_DE);
    expect(deSeoRaw).not.toContain('\u00AD');
  });
});
