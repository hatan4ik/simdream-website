import { describe, expect, it } from 'vitest';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import type { Language } from '@/lib/i18n/translations';

const LANGUAGES: Language[] = ['en', 'he', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[֐-׿]/;
const ARABIC = /[؀-ۿ]/;
const EASTERN_ARABIC_DIGITS = /[٠-٩]/;
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;

function renderedStrings(language: Language): string[] {
  const copy = BOOKING_BLUEPRINT_COPY[language];
  return [
    copy.whatIncludedBtn,
    copy.badge,
    copy.missionArch,
    copy.duration(60),
    copy.handsOnPic,
    copy.handsOnDesc(60),
    copy.takeoffTitle,
    copy.takeoffDesc,
    copy.worldTitle,
    copy.world45,
    copy.world60,
    copy.world90,
    copy.world120,
    copy.worldPro,
    copy.worldFearOfFlying,
    copy.worldBasic,
    copy.observersTitle,
    copy.observersDesc(1),
    copy.observersDesc(2),
    copy.guidanceTitle,
    copy.guidanceDesc,
    copy.highlightsTitle,
    copy.closeBtn,
    copy.closeDialogLabel,
    copy.selectBtn('₪690'),
  ];
}

describe('booking blueprint copy', () => {
  it.each(LANGUAGES)('provides a complete, fact-locked inclusions dialog in %s', (language) => {
    const copy = BOOKING_BLUEPRINT_COPY[language];

    for (const value of renderedStrings(language)) {
      expect(value.trim()).not.toHaveLength(0);
    }

    expect(copy.duration(60)).toContain('60');
    expect(copy.handsOnDesc(60)).toContain('60');
    expect(copy.selectBtn('₪690')).toContain('₪690');
    // 1-guest packages (30m & PRO) must not promise 2 free cockpit jumpseats.
    expect(copy.observersDesc(1)).not.toContain('2');
    expect(copy.observersDesc(2)).toContain('2');
  });

  it('keeps Hebrew operational copy free of unhyphenated prefixes and broken calques', () => {
    const heStrings = renderedStrings('he');
    for (const text of heStrings) {
      expect([...text.matchAll(UNHYPHENATED_HEBREW_PREFIX)]).toEqual([]);
      expect(text).not.toMatch(/לכלול בחבילה|כיסא הקברניט|כיסאות הצופה|צילום ותיעוד וידאו מוזמנים|סשן/);
      expect(text).not.toMatch(ARABIC);
    }
  });

  it('keeps Russian, Arabic, French, Spanish, and German free of known calques and script leaks', () => {
    const ruAll = renderedStrings('ru').join('\n');
    expect(ruAll).not.toMatch(/ОФИЦИАЛЬНЫЙ ПЛАН ПОЛЁТА|ЧТО ВКЛЮЧЕНО В СЕССИЮ|пилота авиалинии|одиссея|Основа взлёта/i);

    const arAll = renderedStrings('ar').join('\n');
    expect(arAll).not.toMatch(EASTERN_ARABIC_DIGITS);
    expect(arAll).not.toMatch(HEBREW);
    expect(arAll).not.toMatch(/ملحمة رائدة|مقعد القائد|مقعد السائق/);

    const esAll = renderedStrings('es').join('\n');
    expect(esAll).not.toMatch(/asiento del capitán|odisea insignia/i);

    const deAll = renderedStrings('de').join('\n');
    expect(deAll).not.toMatch(/Flugsession|Landesession|Flaggschiff-Odyssee/i);

    for (const lang of ['en', 'ru', 'fr', 'es', 'de'] as const) {
      const joined = renderedStrings(lang).join('\n');
      expect(joined).not.toMatch(HEBREW);
      expect(joined).not.toMatch(ARABIC);
    }
  });
});
