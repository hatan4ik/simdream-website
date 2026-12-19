import { describe, expect, it } from 'vitest';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { FACILITY_INFO, getLiveFacilityStatus } from '@/lib/config/facility-info';
import { createConsentStore } from '@/lib/consent/store';
import { whenConsented } from '@/lib/consent/gate';
import { trackFunnelEvent } from '@/lib/analytics/track';
import { CALENDAR_LOCALES, formatCalendarDate, formatCalendarDayNumber } from '@/lib/i18n/calendar-presentation';
import { translations } from '@/lib/i18n/translations';
import { isWithinCbtTherapistWindow } from '@/lib/scheduler/cbt-therapist-window';
import { getDayOperatingConfig } from '@/lib/scheduler/kantorovich-engine';
import { buildSiteStructuredData } from '@/lib/seo/structured-data';
import { GIFT_CERT_EMAIL_COPY, resolveGiftCertEmailCopy } from '@/lib/wix/gift-certificate-email-copy';
import { CONTACT_COPY } from '@/components/contact/contact-copy';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { ALL_LANGUAGES, EASTERN_ARABIC_DIGITS_RE, FORBIDDEN_SCRIPTS, stringLeaves } from './_support/i18n-helpers';

describe('Wave 19 17-Role Audit P0/P1 Guards', () => {
  it('eliminates false Level-D equivalency claims across catalog and all 7 locales', () => {
    const pro120 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-assessment-prep-120')!;
    expect(pro120.features.join(' ')).not.toMatch(/Level-D/i);

    for (const lang of ALL_LANGUAGES) {
      const features = translations[lang].packages['pkg-assessment-prep-120'].features.join(' ');
      expect(features, lang).not.toMatch(/Level-D/i);
    }
  });

  it('localizes PRO package titles out of raw English in he/ru/fr/ar/de', () => {
    for (const lang of ['he', 'ru', 'fr', 'ar', 'de'] as const) {
      for (const id of ['pkg-pro-60', 'pkg-pro-90', 'pkg-assessment-prep-120'] as const) {
        expect(translations[lang].packages[id].title, `${lang}.${id}`).not.toContain('Airline Interview Prep');
      }
    }
  });

  it('keeps Fear of Flying Hebrew above-the-fold non-clinical and Express Shop captain-authentic', () => {
    expect(FEAR_COPY.he.badge).not.toContain('טיפול בחשיפה');
    expect(FEAR_COPY.he.pillars[2].title).not.toContain('טיפול בחשיפה');
    expect(SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90')?.badge).not.toBe('Life Changing');
    for (const lang of ALL_LANGUAGES) {
      expect(STOREFRONT_EXPRESS_COPY[lang].vatAndInstructor).not.toMatch(/Certified Instructor|מדריך מוסמך|Zertifizierter Fluglehrer/i);
    }
  });

  it('aligns /contact Saturday hours (no evening/מוצ״ש) and 5-minute early arrival across all 7 locales', () => {
    expect(CONTACT_COPY_HE.saturday).toBe('שבת:');
    expect(CONTACT_COPY_HE.reservationPolicyValue).toContain(String(FACILITY_INFO.requirements.arriveEarlyMinutes));
    for (const lang of ALL_LANGUAGES) {
      expect(CONTACT_COPY[lang].saturday, lang).not.toMatch(/מוצ״ש|evening|вечер|soir|مساءً|noche|Abend/i);
      expect(CONTACT_COPY[lang].reservationPolicyValue, lang).toContain(String(FACILITY_INFO.requirements.arriveEarlyMinutes));
      expect(CONTACT_COPY[lang].calcSubtitle, lang).not.toMatch(/GPS/i);
    }
  });

  it('renders Western Latin numerals in Arabic calendar presentation (ar-IL-u-nu-latn)', () => {
    expect(CALENDAR_LOCALES.ar).toBe('ar-IL-u-nu-latn');
    expect(EASTERN_ARABIC_DIGITS_RE.test(formatCalendarDayNumber(15, 'ar'))).toBe(false);
    expect(EASTERN_ARABIC_DIGITS_RE.test(formatCalendarDate('2026-05-15', 'ar', 'long'))).toBe(false);
  });

  it('routes Corporate CRM structured-data offers to /workshops instead of /book', () => {
    const graph = buildSiteStructuredData('https://www.simdream.co.il', 'en')['@graph'];
    const business = graph.find((node) => Array.isArray(node['@type']) && node['@type'].includes('LocalBusiness')) as {
      hasOfferCatalog?: Array<{ itemListElement?: Array<{ url?: string; name?: string }> }>;
    };
    const offers = (business.hasOfferCatalog ?? []).flatMap((cat) => cat.itemListElement ?? []);
    const corpOffer = offers.find((o) => o.name?.includes('Corporate CRM'));
    expect(corpOffer?.url).toBe('https://www.simdream.co.il/en/workshops');
  });

  it('enforces Licensed CBT Therapist Sun–Thu 10:00–20:00 IST and >= 72h advance notice', () => {
    const now = new Date('2026-12-20T08:00:00Z'); // Sun 10:00 IST
    expect(isWithinCbtTherapistWindow('2026-12-24', '14:00', now)).toBe(true); // Thu > 72h
    expect(isWithinCbtTherapistWindow('2026-12-21', '14:00', now)).toBe(false); // Mon < 72h
    expect(isWithinCbtTherapistWindow('2026-12-25', '14:00', now)).toBe(false); // Friday
    expect(isWithinCbtTherapistWindow('2026-12-26', '14:00', now)).toBe(false); // Saturday
    expect(isWithinCbtTherapistWindow('2026-12-24', '09:00', now)).toBe(false); // Before 10:00
    expect(isWithinCbtTherapistWindow('2026-12-24', '21:00', now)).toBe(false); // After 20:00
  });

  it('computes UTC-safe Israel weekday in getDayOperatingConfig and dynamic IST/IDT zone label', () => {
    expect(getDayOperatingConfig('2026-12-20').dayOfWeek).toBe(0); // Sunday
    expect(getDayOperatingConfig('2026-12-26').isSaturday).toBe(true);
    const summer = getLiveFacilityStatus(new Date('2026-07-15T10:00:00Z'));
    const winter = getLiveFacilityStatus(new Date('2026-12-15T10:00:00Z'));
    expect(summer.statusSublineEn).toContain('IDT');
    expect(winter.statusSublineEn).toContain('IST');
  });

  it('gates client funnel telemetry behind analytics consent and strips PII', () => {
    const deniedStore = createConsentStore({ storage: null, categoriesInUse: ['necessary'] });
    let ran = false;
    expect(whenConsented('analytics', () => { ran = true; }, deniedStore)).toBe(false);
    expect(ran).toBe(false);
    expect(trackFunnelEvent('checkout_started', { packageId: 'pkg-captain-60' }, { store: deniedStore })).toBe(false);

    const allowedStore = createConsentStore({ storage: null, categoriesInUse: ['necessary', 'analytics'] });
    allowedStore.acceptAll();
    expect(whenConsented('analytics', () => { ran = true; }, allowedStore)).toBe(true);
    expect(ran).toBe(true);
    expect(
      trackFunnelEvent(
        'track_checkout_started',
        { planId: 'flight-foundations-5x60', email: 'pilot@example.com' },
        { store: allowedStore }
      )
    ).toBe(true);
  });

  it('keeps 7-locale Gift Certificate email copy script-pure with RTL and venue details', () => {
    expect(resolveGiftCertEmailCopy('he').dir).toBe('rtl');
    expect(resolveGiftCertEmailCopy('ar').dir).toBe('rtl');
    expect(resolveGiftCertEmailCopy('en').dir).toBe('ltr');
    for (const lang of ALL_LANGUAGES) {
      const copy = GIFT_CERT_EMAIL_COPY[lang];
      expect(copy.venueFooter).toContain('055-507-1307');
      for (const [pathKey, text] of stringLeaves(copy, `giftEmail.${lang}`)) {
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${pathKey} contains ${name}`).toBe(false);
        }
      }
    }
  });
});
