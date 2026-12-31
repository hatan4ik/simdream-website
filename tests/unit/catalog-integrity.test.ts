import { describe, expect, it } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  orderGiftCertificatePackages,
} from '@/lib/catalog/gift-voucher-packages';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import {
  GROUND_SCHOOL_ACADEMIC_HOURS,
  GROUND_SCHOOL_COPY,
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_CURRICULA,
  GROUND_SCHOOL_DURATION_WEEKS,
  GROUND_SCHOOL_FAA_REFERENCES,
  GROUND_SCHOOL_INSTRUCTOR,
  GROUND_SCHOOL_LESSONS,
  GROUND_SCHOOL_OFFERING_IDS,
  GROUND_SCHOOL_ORAL_PREP,
  GROUND_SCHOOL_READING_ASSIGNMENTS,
  GROUND_SCHOOL_READING_PLANS,
  GROUND_SCHOOL_TUITION_ILS,
  getGroundSchoolOfferingTuitionIls,
} from '@/lib/data/ground-school';
import { GROUND_SCHOOL_INSTRUCTOR_OLEG } from '@/lib/ground-school/constants';
import { LANGUAGES } from '@/lib/i18n/translations';
import { getKantorovichPricing, timeToMinutes } from '@/lib/scheduler/kantorovich-engine';

const ALLOWED_DURATIONS = [30, 45, 60, 90, 120, 240];

interface QuickCombo {
  id: string;
  title: string;
  subtitle: string;
  addonIds: string[];
}

function readQuickCombos(): QuickCombo[] {
  return STOREFRONT_EXPRESS_COPY.en.quickCombos.map(({ id, title, subtitle, addonIds }) => ({
    id,
    title,
    subtitle,
    addonIds: [...addonIds],
  }));
}

/** How marketing copy may name each airport the catalog sells, keyed by ICAO code. */
const AIRPORT_NAMES: Record<string, string[]> = {
  VQPR: ['Paro'],
  VHHX: ['Kai Tak', 'Hong Kong'],
  LOWI: ['Innsbruck'],
  EGLL: ['Heathrow'],
  LFPG: ['CDG', 'Charles de Gaulle'],
  EHAM: ['Schiphol', 'Amsterdam'],
  LGKR: ['Corfu'],
  LGSK: ['Skiathos'],
  LFMN: ['Nice'],
  KLGA: ['LaGuardia', 'New York'],
  KDCA: ['Washington'],
  KSFO: ['San Francisco'],
  EGLC: ['London City'],
  RJTT: ['Haneda', 'Tokyo'],
  KLAS: ['Las Vegas'],
  NZQN: ['Queenstown'],
  LSGG: ['Geneva'],
  LOWS: ['Salzburg'],
  TNCM: ['St. Maarten', 'Maho'],
  SBRJ: ['Rio', 'Santos Dumont'],
  VRMM: ['Maldives', 'Malé'],
  OMDB: ['Dubai'],
  LXGB: ['Gibraltar'],
  LCLK: ['Larnaca'],
  LLET: ['Eilat'],
  EDDI: ['Tempelhof', 'Berlin'],
  LGAT: ['Ellinikon', 'Athens'],
  LICR: ['Reggio Calabria'],
  LIRN: ['Naples'],
  LICC: ['Catania', 'Etna'],
  SAWH: ['Ushuaia'],
  SCCI: ['Punta Arenas'],
  SAZS: ['Bariloche'],
  EINN: ['Shannon'],
  LPLA: ['Lajes', 'Azores'],
  CYQX: ['Gander'],
  RJBB: ['Kansai', 'Osaka'],
  VMMC: ['Macau'],
  WADD: ['Bali', 'Ngurah Rai'],
  RKPK: ['Busan', 'Gimhae'],
  RCSS: ['Songshan', 'Taipei'],
  RJFF: ['Fukuoka'],
  OJAQ: ['Aqaba'],
  HESH: ['Sharm el-Sheikh'],
  OOMS: ['Muscat'],
  LGRP: ['Rhodes'],
  LGSR: ['Santorini'],
  LCPH: ['Paphos'],
  BIIS: ['Ísafjörður', 'Isafjordur'],
  EFRO: ['Rovaniemi'],
  PAFA: ['Fairbanks'],
  KATL: ['Atlanta'],
  KPSM: ['Portsmouth'],
  KMCI: ['Kansas City'],
};

const icaoCodes = (text: string) => [...text.matchAll(/\(([A-Z]{4})\)/g)].map((match) => match[1]);
const mentions = (copy: string, icao: string) =>
  (AIRPORT_NAMES[icao] ?? []).some((name) =>
    new RegExp(`(?<!\\p{L})${name.replace('.', '\\.')}(?!\\p{L})`, 'iu').test(copy)
  );
const addonById = (id: string) => FLIGHT_ADDONS.find((addon) => addon.id === id);

describe('package catalog', () => {
  it('uses unique package ids and slugs', () => {
    expect(new Set(SIMULATOR_PACKAGES.map((pkg) => pkg.id)).size).toBe(SIMULATOR_PACKAGES.length);
    expect(new Set(SIMULATOR_PACKAGES.map((pkg) => pkg.slug)).size).toBe(SIMULATOR_PACKAGES.length);
  });

  it('uses only durations the scheduler supports', () => {
    expect(SIMULATOR_PACKAGES.filter((pkg) => !ALLOWED_DURATIONS.includes(pkg.durationMinutes)).map((pkg) => pkg.id)).toEqual([]);
  });

  it('lists exactly the three official PRO tiers at ₪950, ₪1,285 and ₪1,710', () => {
    const training = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'training').map(
      ({ title, durationMinutes, priceIls }) => ({ title, durationMinutes, priceIls })
    );
    expect(training).toEqual([
      { title: 'Airline Interview Prep 60 PRO', durationMinutes: 60, priceIls: 950 },
      { title: 'Airline Interview Prep 90 PRO', durationMinutes: 90, priceIls: 1285 },
      { title: 'Airline Interview Prep 120 PRO', durationMinutes: 120, priceIls: 1710 },
    ]);
  });

  it('offers the full consumer ladder of 30, 45, 60, 90 and 120 minutes', () => {
    expect(
      SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'recreational').map((pkg) => pkg.durationMinutes)
    ).toEqual([30, 45, 60, 90, 120]);
  });

  it('keeps named gift certificates on the 30/60/90/120 package ladder at canonical prices', () => {
    const certificates = orderGiftCertificatePackages(SIMULATOR_PACKAGES);
    expect(certificates.map((pkg) => pkg.id)).toEqual(GIFT_CERTIFICATE_PACKAGE_IDS);
    expect(certificates.map((pkg) => pkg.durationMinutes)).toEqual([30, 60, 90, 120]);
    expect(certificates.map(giftCertificateAmount)).toEqual([450, 690, 890, 1200]);
  });

  it('marks only the 45-minute promo as daytime-only', () => {
    expect(SIMULATOR_PACKAGES.filter((pkg) => pkg.daytimeOnly).map((pkg) => pkg.id)).toEqual(['pkg-promo-45']);
  });

  it('prices each consumer package at the engine tariff for its duration, including the 90-minute prime-time rate', () => {
    const consumer = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'recreational');
    const day = timeToMinutes('10:00');
    const prime = timeToMinutes('19:15');
    expect(
      consumer.map((pkg) => [pkg.id, pkg.priceIls, pkg.primeTimePriceIls ?? pkg.priceIls])
    ).toEqual(
      consumer.map((pkg) => [
        pkg.id,
        getKantorovichPricing(pkg.durationMinutes, day, false).dynamicPriceIls,
        pkg.daytimeOnly ? pkg.priceIls : getKantorovichPricing(pkg.durationMinutes, prime, false).dynamicPriceIls,
      ])
    );
  });

  it('keeps a single Fear of Flying course and a single corporate workshop', () => {
    expect(SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'fear_of_flying').map((pkg) => pkg.id)).toEqual([
      'pkg-fear-of-flying-90',
    ]);
    expect(SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'corporate').map((pkg) => [pkg.id, pkg.durationMinutes])).toEqual([
      ['pkg-corporate-crm', 240],
    ]);
  });
});

describe('add-on catalog', () => {
  it('uses unique add-on ids', () => {
    expect(new Set(FLIGHT_ADDONS.map((addon) => addon.id)).size).toBe(FLIGHT_ADDONS.length);
  });

  it('gives every add-on a positive price and a whole, non-negative number of minutes', () => {
    expect(
      FLIGHT_ADDONS.filter((addon) => !(addon.priceIls > 0) || !Number.isInteger(addon.durationMinutes) || addon.durationMinutes < 0)
    ).toEqual([]);
  });

  it('names three airports with ICAO codes in every trio', () => {
    const trios = FLIGHT_ADDONS.filter((addon) => /Trio/.test(addon.name));
    expect(trios.length).toBeGreaterThanOrEqual(8);
    expect(trios.filter((addon) => icaoCodes(addon.name).length !== 3).map((addon) => addon.id)).toEqual([]);
  });

  it('knows a marketing name for every catalog airport, and that name appears in its add-on', () => {
    const unnamed = FLIGHT_ADDONS.flatMap((addon) =>
      icaoCodes(addon.name)
        .filter((icao) => !mentions(`${addon.name} ${addon.description}`, icao))
        .map((icao) => `${addon.id}:${icao}`)
    );
    expect(unnamed).toEqual([]);
  });
});

describe('storefront quick combos', () => {
  const combos = readQuickCombos();

  it('parses the combos from the storefront source', () => {
    expect(combos.map((combo) => combo.id)).toEqual(['combo-eu-captain', 'combo-extreme-ops', 'combo-med-guest']);
    expect(new Set(combos.map((combo) => combo.id)).size).toBe(combos.length);
  });

  // UNIT-5 (missing add-on id) and UNIT-6/UNIT-7 (wrong airports in the copy) are fixed.
  const KNOWN: { unknownAddon: Record<string, string>; airports: Record<string, string> } = {
    unknownAddon: {},
    airports: {},
  };

  for (const combo of combos) {
    const addonDefect = (KNOWN.unknownAddon as Record<string, string>)[combo.id];
    const addonTitle = `bundles only add-ons that exist in the catalog (${combo.id})`;
    (addonDefect ? it.fails : it)(addonDefect ? `[KNOWN-DEFECT ${addonDefect}] ${addonTitle}` : addonTitle, () => {
      expect(combo.addonIds.filter((id) => !addonById(id))).toEqual([]);
    });

    const airportDefect = (KNOWN.airports as Record<string, string>)[combo.id];
    const airportTitle = `names every airport its bundled add-ons fly to (${combo.id})`;
    (airportDefect ? it.fails : it)(airportDefect ? `[KNOWN-DEFECT ${airportDefect}] ${airportTitle}` : airportTitle, () => {
      const copy = `${combo.title} ${combo.subtitle}`;
      const bundled = combo.addonIds.flatMap((id) => icaoCodes(addonById(id)?.name ?? ''));
      expect(bundled.length).toBeGreaterThan(0);
      expect(bundled.filter((icao) => !mentions(copy, icao))).toEqual([]);
    });

    it(`advertises the same extra minutes as its add-ons (${combo.id})`, () => {
      const advertised = [...combo.subtitle.matchAll(/\(\+(\d+)m\)/g)].reduce((sum, match) => sum + Number(match[1]), 0);
      const actual = combo.addonIds.reduce((sum, id) => sum + (addonById(id)?.durationMinutes ?? 0), 0);
      expect(advertised).toBeGreaterThan(0);
      expect(advertised).toBe(actual);
    });

    it(`names no catalog airport outside its bundle (${combo.id})`, () => {
      const copy = `${combo.title} ${combo.subtitle}`;
      const bundled = new Set(combo.addonIds.flatMap((id) => icaoCodes(addonById(id)?.name ?? '')));
      expect(Object.keys(AIRPORT_NAMES).filter((icao) => !bundled.has(icao) && mentions(copy, icao))).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------
// Ground School public registry
// ---------------------------------------------------------------------------

describe('Ground School public registry', () => {
  it('keeps the published total tuition, 8-week schedule, and 16-lesson / 60-hour syllabus exact', () => {
    expect(GROUND_SCHOOL_TUITION_ILS).toBe(5_400);
    expect(Number.isInteger(GROUND_SCHOOL_TUITION_ILS)).toBe(true);
    expect(GROUND_SCHOOL_DURATION_WEEKS).toBe(8);
    expect(GROUND_SCHOOL_ACADEMIC_HOURS).toBe(60);
    expect(GROUND_SCHOOL_INSTRUCTOR.name).toBe('Idan Eisenberg');
    expect(GROUND_SCHOOL_INSTRUCTOR.credentials).toBe('CFI / CFII / MEI');
    expect(GROUND_SCHOOL_INSTRUCTOR.fullCredentials).toBe('FAA CPL / IR / CFI / CFII / MEI · HS-125');
    expect(GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent).toBe(86);
    expect(GROUND_SCHOOL_INSTRUCTOR.photoSrc).toBe('/media/ground-school/idan-eisenberg.webp');
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.name).toBe('Oleg Kazak');
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.credentials).toBe('Gold Seal CFI / CFII / MEI · ATP');
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.fullCredentials).toBe('FAA ATP · Gold Seal CFI / CFII / MEI · Jet Type-Rated');
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience).toBe(10);
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin).toBe(50);
    expect(GROUND_SCHOOL_INSTRUCTOR_OLEG.photoSrc).toBe('/media/ground-school/oleg-kazak.webp');

    expect(GROUND_SCHOOL_LESSONS).toHaveLength(16);
    expect(GROUND_SCHOOL_LESSONS.map((lesson) => lesson.code)).toEqual(
      Array.from({ length: 16 }, (_, index) => `GL${index + 1}`)
    );
    const totalHours = GROUND_SCHOOL_LESSONS.reduce((sum, lesson) => sum + lesson.academicHours, 0);
    expect(totalHours).toBe(60);
    expect(new Set(GROUND_SCHOOL_LESSONS.map((lesson) => lesson.week))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]));

    expect(GROUND_SCHOOL_READING_ASSIGNMENTS).toHaveLength(4);
    expect(GROUND_SCHOOL_READING_PLANS.ifr).toHaveLength(4);
    expect(GROUND_SCHOOL_READING_PLANS.cpl).toHaveLength(4);
    expect(GROUND_SCHOOL_COURSES.ifr).toMatchObject({
      examCode: 'IRA',
      durationWeeks: 6,
      academicHours: 50,
      lessonCount: 12,
      tuitionIls: 4_500,
    });
    expect(GROUND_SCHOOL_COURSES.cpl).toMatchObject({
      examCode: 'CAX',
      durationWeeks: 4,
      academicHours: 40,
      lessonCount: 8,
      tuitionIls: 3_600,
    });
    expect(GROUND_SCHOOL_ORAL_PREP).toEqual({
      id: 'ppl-oral',
      acsCode: 'FAA-S-ACS-6C',
      sessionCount: 3,
      hoursPerSession: 2,
      totalHours: 6,
      hourlyRateIls: 500,
      tuitionIls: 3_000,
    });
    expect(GROUND_SCHOOL_ORAL_PREP.tuitionIls).toBe(
      GROUND_SCHOOL_ORAL_PREP.totalHours * GROUND_SCHOOL_ORAL_PREP.hourlyRateIls
    );
    expect(GROUND_SCHOOL_OFFERING_IDS).toEqual(['ppl', 'ifr', 'cpl', 'ppl-oral']);
    expect(GROUND_SCHOOL_OFFERING_IDS.map((id) => getGroundSchoolOfferingTuitionIls(id))).toEqual([
      5_400,
      4_500,
      3_600,
      3_000,
    ]);
    expect(GROUND_SCHOOL_CURRICULA.ifr).toHaveLength(12);
    expect(GROUND_SCHOOL_CURRICULA.ifr.reduce((sum, l) => sum + l.academicHours, 0)).toBe(50);
    expect(new Set(GROUND_SCHOOL_CURRICULA.ifr.map((l) => l.week))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
    expect(GROUND_SCHOOL_CURRICULA.cpl).toHaveLength(8);
    expect(GROUND_SCHOOL_CURRICULA.cpl.reduce((sum, l) => sum + l.academicHours, 0)).toBe(40);
    expect(new Set(GROUND_SCHOOL_CURRICULA.cpl.map((l) => l.week))).toEqual(new Set([1, 2, 3, 4]));

    const ifrRefsText = [
      ...GROUND_SCHOOL_CURRICULA.ifr.flatMap((lesson) => lesson.faaRefs),
      ...GROUND_SCHOOL_READING_PLANS.ifr.map((stage) => stage.phakChapters),
    ].join(' ');
    expect(ifrRefsText).toContain('FAA-H-8083-15B');
    expect(ifrRefsText).toContain('FAA-H-8083-16B');
    expect(ifrRefsText).toContain('FAA-S-ACS-8C');

    const cplRefsText = [
      ...GROUND_SCHOOL_CURRICULA.cpl.flatMap((lesson) => lesson.faaRefs),
      ...GROUND_SCHOOL_READING_PLANS.cpl.map((stage) => stage.phakChapters),
    ].join(' ');
    expect(cplRefsText).toContain('FAA-S-ACS-7B');
    expect(cplRefsText).toContain('Part 119');
    expect(cplRefsText).toContain('AC 120-12A');

    expect(GROUND_SCHOOL_FAA_REFERENCES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(GROUND_SCHOOL_FAA_REFERENCES.map((ref) => ref.tier))).toEqual(
      new Set(['private', 'instrument', 'commercial', 'cfi'])
    );
    // All 17 PHAK chapters (1–17) must be mapped across the 16 lessons & 4 reading stages.
    const allRefsText = [
      ...GROUND_SCHOOL_LESSONS.flatMap((lesson) => lesson.faaRefs),
      ...GROUND_SCHOOL_READING_ASSIGNMENTS.map((stage) => stage.phakChapters),
    ].join(' ');
    expect(allRefsText).toContain('FAA-H-8083-25C');
    for (const ch of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
      expect(allRefsText, `PHAK Ch. ${ch}`).toMatch(new RegExp(`\\b${ch}\\b`));
    }
    for (const ref of GROUND_SCHOOL_FAA_REFERENCES) {
      expect(ref.url.startsWith('https://www.faa.gov/')).toBe(true);
    }
  });

  it.each(LANGUAGES)('provides the full 8-week curriculum and enrollment journey in $nativeName', ({ code: language }) => {
    const copy = GROUND_SCHOOL_COPY[language];

    expect(copy.heroTitle.length).toBeGreaterThan(20);
    expect(copy.whyUsTitle.length).toBeGreaterThan(15);
    expect(copy.whyUsPillars).toHaveLength(5);
    expect(copy.learnPillars).toHaveLength(8);
    expect(Object.keys(copy.courseTabs)).toEqual(['ppl', 'ifr', 'cpl']);
    expect(copy.advancedTracks.ifr.learnPillars).toHaveLength(6);
    expect(copy.advancedTracks.cpl.learnPillars).toHaveLength(4);
    expect(copy.audienceItems).toHaveLength(4);
    expect(copy.formatItems).toHaveLength(3);
    expect(Object.keys(copy.pathwayOptions)).toEqual(['faa', 'easa', 'exploring']);
    expect(Object.keys(copy.modalityOptions)).toEqual(['online', 'in_person', 'hybrid']);
    expect(copy.disclosure).toMatch(/not|אינם|не|n’est|ليست|no|keine/i);
    // Customer-facing debranding & third-party school hygiene
    const serialized = JSON.stringify(copy);
    expect(serialized).not.toMatch(/\bWix\b/i);
    expect(serialized).not.toMatch(/New Era Aviation|WIFA|idan\.eisenberg/i);
  });
});
