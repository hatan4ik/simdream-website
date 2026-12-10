import { describe, expect, it } from 'vitest';
import { STOREFRONT_CALENDAR_COPY } from '@/components/scheduler/storefront-copy';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { translations, type Language } from '@/lib/i18n/translations';

const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const WIX_LEAK = /\bwix\b|וויקס|ויקס|викс|ويكس/i;
const AMAZON_WAREHOUSE_JARGON = /\bin stock\b|\bprime\b|\bbuy box\b|صندوق/i;
const ORPHANED_NUMBER_PREFIX = /^\s*4\.\s*/;
const UNHYPHENATED_HEBREW_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/;

describe('Express Shop 7-locale copy & Spanish /es/book localization', () => {
  it('translates every Spanish es.booking key with zero raw English leaks and zero Wix platform leaks', () => {
    const enBooking = translations.en.booking;
    const esBooking = translations.es.booking;
    // Language-neutral abbreviation shared verbatim between English and Spanish.
    const languageNeutralKeys = new Set<keyof typeof enBooking>(['minutesShort']);

    const untranslated: string[] = [];
    for (const key of Object.keys(enBooking) as Array<keyof typeof enBooking>) {
      const esValue = esBooking[key];
      const enValue = enBooking[key];
      expect(esValue.trim().length, `es.booking.${key} must not be empty`).toBeGreaterThan(0);
      expect(esValue, `es.booking.${key} must not expose Wix`).not.toMatch(WIX_LEAK);
      if (!languageNeutralKeys.has(key) && esValue === enValue) {
        untranslated.push(key);
      }
    }
    expect(untranslated).toEqual([]);

    // Explicit checks for Express Shop View Switcher, Buy Box, Voucher & Account Notice keys
    expect(esBooking.storefrontTitle).toContain('Boeing 737 MAX');
    expect(esBooking.storefrontView).toContain('1 página');
    expect(esBooking.wizardView).toContain('3 pasos');
    expect(esBooking.pilotName).toMatch(/\s\*$/);
    expect(esBooking.pilotEmail).toMatch(/\s\*$/);
    expect(esBooking.pilotPhone).toMatch(/\s\*$/);
    expect(esBooking.proceedToPayment).toContain('pago seguro');
    expect(esBooking.processing).toBe('Procesando...');
    expect(esBooking.wixCheckoutNotice).toContain('invitado');
    expect(esBooking.wixCouponCodeType).toBe('Código promocional');
    expect(esBooking.wixGiftCardCodeType).toBe('Tarjeta regalo');
    expect(esBooking.removeVoucher).toBe('Quitar código');
    expect(esBooking.discountApplied).toBe('descuento aplicado');
    expect(esBooking.resetVoucher).toBe('Restablecer');
    expect(esBooking.guestCheckoutNotice).toContain('invitado');
    expect(esBooking.signInToSaveBookings).toContain('Inicia sesión');
  });

  it('keeps booking copy free of internal Wix platform leaks across all 7 locales', () => {
    for (const lang of LOCALES) {
      for (const [key, value] of Object.entries(translations[lang].booking)) {
        expect(value, `${lang}.booking.${key}`).not.toMatch(WIX_LEAK);
      }
    }
  });

  it('removes Amazon/warehouse jargon, orphaned 4. numbering, raw bullets, and ALL-CAPS labels across all 7 locales', () => {
    const allCapsLabel = /^(?:STATUS|DATE|RUNWAY WINDOW|СТАТУС|ДАТА|ОКНО ВЫЛЕТА|STATUT|CRÉNEAU PISTE|ESTADO|FECHA|FRANJA EN PISTA|DATUM|ZEITFENSTER)\s*:$/;

    for (const lang of LOCALES) {
      const copy = STOREFRONT_EXPRESS_COPY[lang];

      // Authentic aviation copy without Amazon/warehouse jargon
      expect(copy.heroBadgePrimary, `${lang}.heroBadgePrimary`).not.toMatch(AMAZON_WAREHOUSE_JARGON);
      expect(copy.heroBadgePrimary, `${lang}.heroBadgePrimary`).toContain('737 MAX');
      expect(copy.buyBoxTitle, `${lang}.buyBoxTitle`).not.toMatch(AMAZON_WAREHOUSE_JARGON);
      expect(copy.statusReady, `${lang}.statusReady`).not.toMatch(AMAZON_WAREHOUSE_JARGON);
      expect(copy.statusReady, `${lang}.statusReady`).not.toMatch(/^●/);

      // Clean sentence-case telemetry labels (no hardcoded ALL-CAPS)
      for (const [field, value] of [
        ['statusLabel', copy.statusLabel],
        ['dateLabel', copy.dateLabel],
        ['runwayWindowLabel', copy.runwayWindowLabel],
      ] as const) {
        expect(value, `${lang}.${field}`).not.toMatch(allCapsLabel);
      }

      // No orphaned "4. " numbering on Express Captain Manifest legend
      expect(copy.expressManifestLegend, `${lang}.expressManifestLegend`).not.toMatch(ORPHANED_NUMBER_PREFIX);

      // Quick combos aligned with 120m tier for 2-addon combos & clean locale formatting
      expect(copy.quickCombos).toHaveLength(3);
      for (const combo of copy.quickCombos) {
        expect(combo.subtitle, `${lang}.${combo.id}`).not.toMatch(WIX_LEAK);
        if (combo.id === 'combo-eu-captain' || combo.id === 'combo-extreme-ops') {
          expect(combo.subtitle, `${lang}.${combo.id} should reference 120m tier`).toContain('120');
        }
        if (lang === 'ar') expect(combo.subtitle).not.toMatch(/[٠-٩]/);
        if (lang === 'he') expect(combo.subtitle).not.toMatch(UNHYPHENATED_HEBREW_PREFIX);
      }
    }
  });

  it('renders grammatically accurate singular and plural open-slot counts across all 7 locales', () => {
    const expectedSingular: Record<Language, string> = {
      en: '1 slot open',
      he: 'משבצת אחת פנויה',
      ru: '1 свободный слот',
      fr: '1 créneau libre',
      ar: 'موعد واحد متاح',
      es: '1 horario disponible',
      de: '1 freier Slot',
    };

    const brokenSingular = /(?:^|\s)1\s+(?:slots|משבצות|слотов|слота|créneaux|مواعيد|horarios|Slots|freie Slots)/;

    for (const lang of LOCALES) {
      const cal = STOREFRONT_CALENDAR_COPY[lang];
      for (const fn of [cal.openSlotsCount, cal.slotsOpenToday]) {
        const one = fn(1);
        expect(one, `${lang} singular`).toBe(expectedSingular[lang]);
        expect(one, `${lang} must not emit broken plural for 1`).not.toMatch(brokenSingular);

        const two = fn(2);
        const five = fn(5);
        expect(two).not.toBe(one);
        expect(five).not.toBe(one);
        if (lang === 'ar') {
          expect(one).not.toMatch(/[٠-٩]/);
          expect(two).not.toMatch(/[٠-٩]/);
          expect(five).not.toMatch(/[٠-٩]/);
        }
      }
    }

    // Locale-specific plural rules for Russian (1 / 2-4 / 5+ / 11 / 21) and Arabic (1 / 2 / 3-10 / 11+)
    expect(STOREFRONT_CALENDAR_COPY.ru.openSlotsCount(2)).toBe('2 свободных слота');
    expect(STOREFRONT_CALENDAR_COPY.ru.openSlotsCount(5)).toBe('5 свободных слотов');
    expect(STOREFRONT_CALENDAR_COPY.ru.openSlotsCount(11)).toBe('11 свободных слотов');
    expect(STOREFRONT_CALENDAR_COPY.ru.openSlotsCount(21)).toBe('21 свободный слот');

    expect(STOREFRONT_CALENDAR_COPY.ar.openSlotsCount(2)).toBe('موعدان متاحان');
    expect(STOREFRONT_CALENDAR_COPY.ar.openSlotsCount(5)).toBe('5 مواعيد متاحة');
    expect(STOREFRONT_CALENDAR_COPY.ar.openSlotsCount(11)).toBe('11 موعداً متاحاً');
  });
});
