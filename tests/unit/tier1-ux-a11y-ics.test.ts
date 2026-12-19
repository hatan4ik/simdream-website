import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildFlightBookingIcs,
  CALENDAR_ACTION_COPY,
  israelWallTimeToUtcDate,
} from '@/lib/booking/calendar-ics';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import {
  ACCESSIBILITY_COPY,
  ACCESSIBILITY_FOOTER_LABEL,
} from '@/lib/legal/accessibility-copy';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import {
  CHECKOUT_OPS_REMINDER,
  HERO_MICRO_TRUST,
  HERO_TRUST_RATING,
} from '@/lib/trust/micro-trust-copy';

const REPO_ROOT = process.cwd();
const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const EASTERN_ARABIC_DIGITS_RE = /[\u0660-\u0669\u06F0-\u06F9]/;

describe('Tier 1 — /accessibility 7-locale statement & script purity', () => {
  it('provides complete, script-pure, Wix-free accessibility copy across all 7 locales', () => {
    for (const lang of LANGUAGE_CODES) {
      const copy = ACCESSIBILITY_COPY[lang];
      const footerLabel = ACCESSIBILITY_FOOTER_LABEL[lang];
      expect(copy, `${lang} copy`).toBeDefined();
      expect(footerLabel.length, `${lang} footer label`).toBeGreaterThan(3);
      expect(copy.sections).toHaveLength(3);

      const allText = [
        footerLabel,
        copy.badge,
        copy.title,
        copy.legalLine,
        copy.address,
        copy.versionLabel,
        copy.intro,
        copy.contactQuestion,
        copy.rulesLinkLabel,
        ...copy.sections.flatMap((s) => [s.title, ...s.items]),
      ].join('\n');

      expect(allText, `${lang} reg number`).toContain(FACILITY_INFO.companyRegistrationNumber);
      expect(allText, `${lang} phone`).toContain(FACILITY_INFO.contact.phoneDisplay);
      expect(allText, `${lang} email`).toContain(FACILITY_INFO.contact.email);
      expect(allText, `${lang} no Wix leak`).not.toMatch(/\bwix\b/i);

      if (lang !== 'he') expect(allText, `${lang} no Hebrew leak`).not.toMatch(HEBREW_RE);
      if (lang !== 'ar') expect(allText, `${lang} no Arabic leak`).not.toMatch(ARABIC_RE);
      if (lang === 'ar') {
        expect(allText, 'Arabic uses Western Latin digits').not.toMatch(EASTERN_ARABIC_DIGITS_RE);
      }
    }
  });
});

describe('Tier 1 — RFC 5545 .ics flight calendar invite generator', () => {
  it('converts Israel Standard Time (winter UTC+2) and Daylight Time (summer UTC+3) accurately', () => {
    const winterUtc = israelWallTimeToUtcDate('2026-12-20', '14:00');
    expect(winterUtc?.toISOString()).toBe('2026-12-20T12:00:00.000Z');

    const summerUtc = israelWallTimeToUtcDate('2026-07-15', '14:00');
    expect(summerUtc?.toISOString()).toBe('2026-07-15T11:00:00.000Z');
  });

  it('rejects impossible calendar dates and malformed times', () => {
    expect(israelWallTimeToUtcDate('2026-02-31', '10:00')).toBeNull();
    expect(israelWallTimeToUtcDate('2026-12-20', '25:00')).toBeNull();
    expect(buildFlightBookingIcs({ date: 'invalid', startTime: '10:00', durationMinutes: 60 })).toBeNull();
  });

  it('emits valid CRLF RFC 5545 VCALENDAR with DTSTART, DTEND, 30-min VALARM, and facility details', () => {
    const ics = buildFlightBookingIcs(
      {
        date: '2026-12-20',
        startTime: '18:30',
        durationMinutes: 90,
        title: 'Captains’ Challenge, 90 min; Tel Aviv',
        bookingReference: 'SD-737-1042',
      },
      new Date('2026-12-19T12:00:00Z')
    );
    expect(ics).not.toBeNull();
    expect(ics).toContain('\r\n');
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('DTSTART:20261220T163000Z\r\n');
    expect(ics).toContain('DTEND:20261220T180000Z\r\n');
    expect(ics).toContain('SUMMARY:SimDream 737 MAX — Captains’ Challenge\\, 90 min\\; Tel Aviv\r\n');
    expect(ics).toContain('UID:SD-737-1042@simdream.co.il\r\n');
    expect(ics).toContain('TRIGGER:-PT30M\r\n');
    expect(ics).toContain(FACILITY_INFO.contact.phoneDisplay);
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('provides script-pure calendar & reschedule labels for all 7 locales', () => {
    for (const lang of LANGUAGE_CODES) {
      const copy = CALENDAR_ACTION_COPY[lang];
      expect(copy.addToCalendar).toContain('.ics');
      expect(copy.rescheduleOrCancel.length).toBeGreaterThan(4);
      const joined = `${copy.addToCalendar} ${copy.rescheduleOrCancel}`;
      if (lang !== 'he') expect(joined).not.toMatch(HEBREW_RE);
      if (lang !== 'ar') expect(joined).not.toMatch(ARABIC_RE);
    }
  });
});

describe('Tier 1 — Hero micro-trust, checkout ops reminder & GUI invariants', () => {
  it('syncs hero trust rating directly from last-known-rating.json and stays script-pure across 7 locales', () => {
    expect(HERO_TRUST_RATING.score).toBe(lastKnownRating.overallRating.toFixed(1));
    expect(HERO_TRUST_RATING.count).toBe(lastKnownRating.totalReviewsCount);

    for (const lang of LANGUAGE_CODES) {
      const trust = HERO_MICRO_TRUST[lang];
      const ops = CHECKOUT_OPS_REMINDER[lang];
      const combined = `${trust.googleLabel} ${trust.captain} ${trust.jumpseats} ${trust.noExperience} ${ops}`;
      expect(combined).not.toMatch(/\bwix\b/i);
      if (lang !== 'he') expect(combined).not.toMatch(HEBREW_RE);
      if (lang !== 'ar') expect(combined).not.toMatch(ARABIC_RE);
      if (lang === 'ar') expect(combined).not.toMatch(EASTERN_ARABIC_DIGITS_RE);
    }
  });

  it('keeps all 5 recreational tiers on home (no slice(0, 4)), ₪200 gift-card default, and 44px switcher targets', () => {
    const homeFeatured = readFileSync(path.join(REPO_ROOT, 'components/home/HomeFeaturedPackages.tsx'), 'utf8');
    expect(homeFeatured).toContain("const featuredPackages = localizedPackages.filter((pkg) => pkg.category === 'recreational');");

    const voucherCheckout = readFileSync(path.join(REPO_ROOT, 'components/vouchers/use-voucher-checkout.ts'), 'utf8');
    expect(voucherCheckout).toContain('const DEFAULT_GIFT_CARD_AMOUNT = 200;');

    const viewSwitcher = readFileSync(path.join(REPO_ROOT, 'components/booking/BookingViewSwitcher.tsx'), 'utf8');
    expect(viewSwitcher).not.toContain('min-h-[40px]');
    expect(viewSwitcher.match(/min-h-\[44px\]/g)?.length).toBe(2);
  });
});
