import { describe, expect, it } from 'vitest';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/translations';
import { getPackageIdentity, SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';

const LANGUAGES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const FORBIDDEN: Record<Language, RegExp[]> = {
  he: [ARABIC],
  ar: [HEBREW],
  en: [HEBREW, ARABIC],
  ru: [HEBREW, ARABIC],
  fr: [HEBREW, ARABIC],
  es: [HEBREW, ARABIC],
  de: [HEBREW, ARABIC],
};

describe('package-selector-copy: 7-language mission identities & step 1 copy', () => {
  it.each(LANGUAGES)('provides evocative non-empty identities for every catalog package in %s without script leaks', (lang) => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const identity = getPackageIdentity(pkg.id, lang, pkg.title);
      expect(identity.name.trim(), `${lang}.${pkg.id}.name`).not.toBe('');
      expect(identity.hook.trim(), `${lang}.${pkg.id}.hook`).not.toBe('');
      // Never bare numeric durations like "60 min" as the mission name
      expect(identity.name, `${lang}.${pkg.id}.name`).not.toMatch(/^\d+\s*min/i);

      for (const field of [identity.name, identity.hook, identity.flag ?? '']) {
        for (const forbidden of FORBIDDEN[lang]) {
          expect(field, `${lang}.${pkg.id}`).not.toMatch(forbidden);
        }
      }
    }
  });

  it.each(['he', 'ar'] as const)('writes %s mission identities in its own script', (lang) => {
    const ownScript = lang === 'he' ? HEBREW : ARABIC;
    for (const pkg of SIMULATOR_PACKAGES) {
      const identity = getPackageIdentity(pkg.id, lang, pkg.title);
      expect(identity.name, `${lang}.${pkg.id}.name`).toMatch(ownScript);
      expect(identity.hook, `${lang}.${pkg.id}.hook`).toMatch(ownScript);
    }
  });

  it.each(LANGUAGES)('provides complete step-1 scheduler copy with dynamic guest-seat counts in %s', (lang) => {
    const copy = SCHEDULER_STEP1_COPY[lang];
    expect(copy).toBeDefined();
    const strings = [
      copy.selectDate,
      copy.selectMission,
      copy.selectProBlock,
      copy.selectTime,
      copy.viewWeek,
      copy.viewMonth,
      copy.previousMonth,
      copy.nextMonth,
      copy.checkNextDay,
      copy.morning,
      copy.afternoon,
      copy.evening,
      copy.recommended,
      copy.availableCount,
      copy.noSlotsForDuration,
      copy.zeroSlotsToday,
      copy.tryMission("Captain's Command", 60),
      copy.guestsIncluded(1),
      copy.guestsIncluded(2),
      copy.captainIncluded,
      copy.missionLockedLabel,
      copy.changeFlightLength,
      copy.hideFlightLengths,
      copy.addMoreUpgradesCta,
      copy.includedInTier(90),
      copy.saveBadge('₪290'),
      copy.minutesShort(90),
      ...copy.dayNamesShort,
      ...copy.monthNames,
    ];
    for (const text of strings) {
      expect(text.trim()).not.toBe('');
      for (const forbidden of FORBIDDEN[lang]) {
        expect(text, `${lang}: ${text}`).not.toMatch(forbidden);
      }
    }
    expect(copy.guestsIncluded(1).trim()).not.toBe('');
    expect(copy.guestsIncluded(2)).toContain('2');
    expect(copy.guestsIncluded(1)).not.toEqual(copy.guestsIncluded(2));
  });

  it('falls back gracefully for unknown package IDs', () => {
    const fallback = getPackageIdentity('pkg-custom-unknown', 'en', 'Custom Charter Flight');
    expect(fallback).toEqual({ name: 'Custom Charter Flight', hook: '' });
  });
});
