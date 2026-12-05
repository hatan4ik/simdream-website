import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_PRO_SESSION_MINUTES, HOME_READOUTS_COPY, HOME_TIMELINE_WAYPOINTS, type HomeReadout } from '@/components/home/home-readouts-copy';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { LANGUAGES } from '@/lib/i18n/translations';
import { REPO_ROOT } from './_support/source';

// The home page readouts were English literals in all seven languages, and two of them stated things
// the business says nowhere else ("1:1 HARDWARE PEGASUS", "TYPE-RATING COCKPIT"). They are copy now:
// translated words, plus codes (designations and numbers) that are identical in every language.

const HEBREW = /[֐-׿]/;
const ARABIC = /[؀-ۿ]/;
const CYRILLIC = /[Ѐ-ӿ]/;
const languages = LANGUAGES.map((language) => language.code);

const readoutsOf = (language: (typeof languages)[number]): HomeReadout[] => [
  ...HOME_READOUTS_COPY[language].experiences,
  ...HOME_READOUTS_COPY[language].pro,
];
const wordsOf = (language: (typeof languages)[number]): string[] => {
  const copy = HOME_READOUTS_COPY[language];
  return [
    ...readoutsOf(language).flatMap((readout) => [readout.label, readout.valueIsCode ? '' : readout.value]),
    copy.timeline.phaseLabel,
    ...copy.timeline.steps.flatMap((step) => [step.tag, step.phase]),
  ].filter(Boolean);
};

describe('home readouts copy', () => {
  it('covers the seven languages with the same shape', () => {
    expect(Object.keys(HOME_READOUTS_COPY).sort()).toEqual([...languages].sort());
    for (const language of languages) {
      const copy = HOME_READOUTS_COPY[language];
      expect(copy.experiences).toHaveLength(4);
      expect(copy.pro).toHaveLength(4);
      expect(copy.timeline.steps).toHaveLength(HOME_TIMELINE_WAYPOINTS.length);
      for (const text of wordsOf(language)) expect(text.trim(), language).not.toBe('');
    }
  });

  it('keeps every code identical across languages, and marks the same cells as codes', () => {
    const shape = (language: (typeof languages)[number]) => readoutsOf(language).map((readout) => (readout.valueIsCode ? readout.value : null));
    for (const language of languages) expect(shape(language), language).toEqual(shape('en'));
    const codes = shape('en').filter(Boolean) as string[];
    expect(codes.length).toBeGreaterThanOrEqual(5);
    // A code must read the same everywhere: no Hebrew, Arabic or Cyrillic letters in it.
    for (const code of codes) expect(code).not.toMatch(new RegExp(`${HEBREW.source}|${ARABIC.source}|${CYRILLIC.source}`));
  });

  it('translates the words: no language other than English shows the English label', () => {
    const english = new Set(wordsOf('en'));
    // French, Spanish and German share a few international words with English.
    const shared = new Set(['Cockpit', 'Coaching', 'Phase', 'Airlines', 'Debriefing']);
    for (const language of languages.filter((code) => code !== 'en')) {
      const same = wordsOf(language).filter((text) => english.has(text) && !shared.has(text));
      expect(same, language).toEqual([]);
    }
    for (const text of wordsOf('he')) expect(text, 'Hebrew copy is written in Hebrew').toMatch(HEBREW);
    for (const text of wordsOf('ar')) expect(text, 'Arabic copy is written in Arabic').toMatch(ARABIC);
    for (const text of wordsOf('ru')) expect(text, 'Russian copy is written in Russian').toMatch(CYRILLIC);
  });

  it('keeps scripts apart (AGENTS.md section 5 rule 2)', () => {
    for (const text of wordsOf('ar')) expect(text).not.toMatch(HEBREW);
    for (const text of wordsOf('he')) expect(text).not.toMatch(ARABIC);
    for (const language of ['en', 'ru', 'fr', 'es', 'de'] as const) {
      for (const text of wordsOf(language)) expect(text, language).not.toMatch(new RegExp(`${HEBREW.source}|${ARABIC.source}`));
    }
  });

  it('states no certification or standard and names no vendor hardware', () => {
    for (const language of languages) {
      const everything = JSON.stringify(HOME_READOUTS_COPY[language]);
      expect(everything).not.toMatch(/pegasus/i);
      expect(everything).not.toMatch(/type[- ]rating/i);
      expect(everything).not.toMatch(/certif|licen[cs]e|logbook/i);
      // Hardware specifications stay in the drawer on /pro (AGENTS.md section 2).
      expect(everything).not.toMatch(/sismo|cpflight|efis|\bmcp\b|\bfms\b|\bcdu\b/i);
    }
  });

  it('takes the PRO session lengths from the package registry', () => {
    const proMinutes = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'training')
      .map((pkg) => pkg.durationMinutes)
      .sort((a, b) => a - b);
    expect(HOME_PRO_SESSION_MINUTES).toBe(proMinutes.join(' · '));
  });
});

describe('home marketing art-direction presentation contracts', () => {
  const readHome = (name: string) => readFileSync(path.join(REPO_ROOT, 'components/home', name), 'utf8');

  it('keeps HomeHero and HomeHowItWorks free of decorative pulsing dots and guards hover transforms with motion-safe', () => {
    const hero = readHome('HomeHero.tsx');
    const hiw = readHome('HomeHowItWorks.tsx');
    expect(hero).not.toContain('animate-pulse');
    expect(hiw).not.toContain('animate-pulse');
    expect(hiw).toContain('motion-safe:group-hover:scale-105');
    expect(hiw).toContain('inset-x-[10%]');
  });

  it('isolates USD prices in LTR and preserves RTL tracking on uppercase home labels', () => {
    const packages = readHome('HomeFeaturedPackages.tsx');
    const whyUs = readHome('HomeWhyUs.tsx');
    expect(packages).toContain('<bdi dir="ltr">${pkg.priceUsd} USD</bdi>');
    expect(packages).toContain('tracking-wider rtl:tracking-normal');
    expect(whyUs).toContain('tracking-wider rtl:tracking-normal');
    expect(whyUs).not.toMatch(/<ul[^>]*font-mono/);
  });

  it('keeps HomeCtaRibbon aligned to text-only Apple-style pills on mapped slate surfaces', () => {
    const ribbon = readHome('HomeCtaRibbon.tsx');
    expect(ribbon).not.toContain('<Plane');
    expect(ribbon).toContain('border-slate-800 bg-slate-900/60');
  });
});
