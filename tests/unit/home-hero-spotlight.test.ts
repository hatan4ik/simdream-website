import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

import { HomeHero } from '@/components/home/HomeHero';
import { HomeHeroSpotlight } from '@/components/home/HomeHeroSpotlight';
import {
  createSpotlightController,
  SPOTLIGHT_INTERVAL_MS,
} from '@/components/home/hero-spotlight-controller';
import { getHeroSpotlightCopy } from '@/components/home/home-hero-spotlight-copy';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';
import {
  CURRENCY_BONUS_DAYS,
  CURRENCY_BONUS_MULTIPLIER,
  POINTS_PER_ILS_SPENT,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import {
  ABOUT_REEL_TEASERS,
  ABOUT_SHOWCASE_MEDIA,
  EXPERIENCE_ROUTE_SCENARIOS,
  FEAR_OF_FLYING_MEDIA,
  HOME_HERO_MEDIA,
  isApprovedMediaUrl,
} from '@/lib/media/cockpit-media';
import { LAST_KNOWN_GOOGLE_RATING } from '@/lib/reviews/use-google-reviews';
import { formatWholeIls } from '@/lib/utils';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_INDIC_DIGITS_RE = /[\u0660-\u0669]/;
const UNEXPANDED_TOKEN_RE = /\{[a-zA-Z0-9_]+\}/;

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45')!;
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120')!;
const GIFT_MIN_ILS = formatWholeIls(Math.min(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));
const GIFT_MAX_ILS = formatWholeIls(Math.max(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));

const REVIEW_COUNT_LOCALES: Record<Language, string> = {
  en: 'en', he: 'he-IL', ru: 'ru', fr: 'fr', ar: 'ar-u-nu-latn', es: 'es', de: 'de-DE',
};

function formatExpectedCount(language: Language, count: number): string {
  return new Intl.NumberFormat(REVIEW_COUNT_LOCALES[language]).format(count);
}

function renderInLanguage(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('HomeHeroSpotlight 7-locale registry-derived copy & brand rules', () => {
  it.each(ALL_LANGUAGES)(
    'renders all 6 slides in conversion order with registry-derived numbers in %s',
    (language) => {
      const copy = getHeroSpotlightCopy(language);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);

      expect(copy.slides).toHaveLength(6);
      expect(copy.slides.map((s) => s.id)).toEqual([
        'offers-birthday-salute',
        'google-reviews',
        'daytime-special-45',
        'crew-club-loyalty',
        'pro-airline-screening',
        'gifts-vouchers',
      ]);
      expect(copy.slides.map((s) => s.href)).toEqual([
        '/offers',
        FACILITY_INFO.googleReviewsDirectUrl,
        `/book?package=${DAYTIME_PKG.slug}`,
        '/crew-club',
        '/pro',
        '/gifts',
      ]);

      const [offers, reviews, daytime, crewClub, pro, gifts] = copy.slides;
      const offersText = `${offers.tag} ${offers.headline} ${offers.subline}`;
      expect(offers.external).toBe(false);
      expect(offersText).toContain(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%–${BIRTHDAY_DISCOUNT_PERCENT}%`);
      expect(offersText).toContain('BRAVO15');
      expect(offersText).toContain(String(ULTIMATE_PKG.durationMinutes));
      expect(offersText).toContain(formatWholeIls(ULTIMATE_PKG.priceIls));

      const reviewsText = `${reviews.tag} ${reviews.headline} ${reviews.subline} ${reviews.cta}`;
      expect(reviews.external).toBe(true);
      expect(reviews.accent).toBe('amber');
      expect(reviews.imageSrc).toBe('/media/cockpit/captain-mentorship.webp');
      expect(reviews.width).toBe(1200);
      expect(reviews.height).toBe(900);
      expect(reviewsText).toContain(`${expectedRating} ★`);
      expect(reviewsText).toContain(expectedCount);
      expect(reviewsText).toContain('SimDream');
      expect(reviewsText).toMatch(/Google/i);

      const daytimeText = `${daytime.tag} ${daytime.headline} ${daytime.subline}`;
      expect(daytimeText).toContain(String(DAYTIME_PKG.durationMinutes));
      expect(daytimeText).toContain(formatWholeIls(DAYTIME_PKG.priceIls));
      expect(daytimeText).toContain('10:00–18:00');
      expect(daytimeText).toContain(String(DAYTIME_PKG.guestSeats));

      const crewText = `${crewClub.tag} ${crewClub.headline} ${crewClub.subline}`;
      expect(crewText).toContain('SimDream');
      expect(crewText).toContain(`₪1 = ${POINTS_PER_ILS_SPENT}`);
      expect(crewText).toContain(`${CURRENCY_BONUS_MULTIPLIER}×`);
      expect(crewText).toContain(String(CURRENCY_BONUS_DAYS));
      expect(crewText).toContain(formatWholeIls(WINGMAN_FRIEND_PROMO_ILS));
      expect(crewText).toContain(formatWholeIls(WINGMAN_REFERRER_GIFTCARD_ILS));

      const proText = `${pro.tag} ${pro.headline} ${pro.subline}`;
      expect(proText).toContain('PRO');
      expect(proText).toContain('Raw Data');
      expect(proText).toContain('V1');
      expect(proText).toContain('ILS');
      expect(proText).toContain('EL AL · Arkia · Ryanair');
      expect(proText).toContain(String(ULTIMATE_PKG.durationMinutes));
      expect(proText).toContain(String(GRAND_PKG.durationMinutes));

      const giftsText = `${gifts.tag} ${gifts.headline} ${gifts.subline}`;
      expect(giftsText).toContain('Boeing 737 MAX');
      expect(giftsText).toContain(`${GIFT_MIN_ILS}–${GIFT_MAX_ILS}`);
      expect(giftsText).toContain(String(DAYTIME_PKG.guestSeats));

      const allText = JSON.stringify(copy);
      expect(allText).not.toMatch(/Sim\s+Dream/i);
      expect(allText).not.toMatch(/\bwix\b/i);
      expect(allText).not.toContain('10+');
      expect(allText).not.toMatch(/Discounted Promotion/i);
      expect(allText).not.toContain('נטו');
      expect(JSON.stringify(copy.slides)).not.toMatch(UNEXPANDED_TOKEN_RE);
      expect(copy.controls.goToSlide).toContain('{index}');
      expect(copy.controls.goToSlide).toContain('{total}');
      expect(copy.controls.opensNewTab.length).toBeGreaterThan(3);

      if (language !== 'he') expect(HEBREW_RE.test(allText)).toBe(false);
      if (language !== 'ar') expect(ARABIC_RE.test(allText)).toBe(false);
      if (language === 'ar') expect(ARABIC_INDIC_DIGITS_RE.test(allText)).toBe(false);
    }
  );

  it.each(ALL_LANGUAGES)(
    'dynamically interpolates live rating, formatted count, and directReviewsUrl in %s',
    (language) => {
      const liveSnapshot = {
        overallRating: 4.9,
        totalReviewsCount: 1234,
        directReviewsUrl: 'https://maps.google.example/simdream-reviews',
      };
      const copy = getHeroSpotlightCopy(language, liveSnapshot);
      const reviewsSlide = copy.slides[1];
      const expectedFormattedCount = formatExpectedCount(language, liveSnapshot.totalReviewsCount);

      expect(reviewsSlide.id).toBe('google-reviews');
      expect(reviewsSlide.href).toBe(liveSnapshot.directReviewsUrl);
      expect(reviewsSlide.tag).toContain('4.9 ★');
      expect(reviewsSlide.headline).toContain('4.9 ★');
      expect(reviewsSlide.headline).toContain(expectedFormattedCount);
      if (language === 'ar') {
        expect(ARABIC_INDIC_DIGITS_RE.test(reviewsSlide.headline)).toBe(false);
        expect(reviewsSlide.headline).toContain('1,234');
      }
    }
  );

  it('uses one-word SimDream across cockpit-media-catalog.ts captions, alts, and tags', () => {
    const allCatalogEntries = [
      HOME_HERO_MEDIA,
      ...ABOUT_SHOWCASE_MEDIA,
      FEAR_OF_FLYING_MEDIA,
      ...ABOUT_REEL_TEASERS,
      ...EXPERIENCE_ROUTE_SCENARIOS.map((s) => s.media),
    ];
    const serialized = JSON.stringify(allCatalogEntries);
    expect(serialized).not.toMatch(/Sim\s+Dream/i);
    expect(serialized).toContain('SimDream');
  });

  it('uses only approved local cockpit WebPs that pass isApprovedMediaUrl() and exist on disk', () => {
    const { slides } = getHeroSpotlightCopy('en');
    for (const slide of slides) {
      expect(isApprovedMediaUrl(slide.imageSrc), slide.imageSrc).toBe(true);
      expect(slide.imageSrc).not.toMatch(/\.gif/i);
      expect(slide.imageSrc).not.toMatch(/^\/gift-cards\//i);
      expect(slide.width).toBeGreaterThan(0);
      expect(slide.height).toBeGreaterThan(0);
      const diskPath = join(process.cwd(), 'public', slide.imageSrc.slice(1));
      expect(existsSync(diskPath), `Missing image ${slide.imageSrc}`).toBe(true);
    }
  });

  it('never imports heavy offers-data.ts or subscription-passes.ts in client spotlight modules', () => {
    for (const relPath of [
      'components/home/HomeHeroSpotlight.tsx',
      'components/home/hero-spotlight-controller.ts',
      'components/home/home-hero-spotlight-specs.ts',
      'components/home/home-hero-spotlight-copy.ts',
    ]) {
      const source = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(source).not.toContain('offers-data');
      expect(source).not.toContain('subscription-passes');
    }
  });
});

describe('HomeHeroSpotlight 4500ms rotation controller & accessibility triggers', () => {
  it('auto-rotates every 4500ms through slides 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 0', () => {
    vi.useFakeTimers();
    expect(SPOTLIGHT_INTERVAL_MS).toBe(4500);

    const controller = createSpotlightController({ slideCount: 6 });
    controller.start();
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(4499);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(1);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    for (const expectedIndex of [2, 3, 4, 5, 0]) {
      vi.advanceTimersByTime(4500);
      expect(controller.getSnapshot().activeIndex).toBe(expectedIndex);
    }

    controller.stop();
  });

  it('pauses on hover, focus, and Pause button toggle, and resumes cleanly', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 6 });
    controller.start();

    controller.setHovered(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(13500);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.setHovered(false);
    expect(controller.getSnapshot().isAutoRotating).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    controller.setFocusWithin(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    controller.setFocusWithin(false);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.togglePause();
    expect(controller.getSnapshot().isUserPaused).toBe(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.togglePause();
    expect(controller.getSnapshot().isUserPaused).toBe(false);
    expect(controller.getSnapshot().isAutoRotating).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(3);

    controller.stop();
  });

  it('stays static on slide 0 under prefers-reduced-motion: reduce while allowing manual navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 6, reducedMotion: true });
    controller.start();

    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(27000);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.next();
    expect(controller.getSnapshot().activeIndex).toBe(1);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(5);
    controller.goTo(2);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.stop();
  });

  it('resets the 4500ms timer on manual Prev/Next/dot navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 6 });
    controller.start();

    vi.advanceTimersByTime(3000);
    controller.goTo(4);
    expect(controller.getSnapshot().activeIndex).toBe(4);
    expect(controller.getSnapshot().lastChangeManual).toBe(true);

    // Only 3000ms after manual switch: must NOT advance yet (timer was reset to full 4500ms)
    vi.advanceTimersByTime(3000);
    expect(controller.getSnapshot().activeIndex).toBe(4);

    // Remaining 1500ms completes the fresh 4500ms window
    vi.advanceTimersByTime(1500);
    expect(controller.getSnapshot().activeIndex).toBe(5);
    expect(controller.getSnapshot().lastChangeManual).toBe(false);

    controller.stop();
  });
});

describe('HomeHeroSpotlight & HomeHero SSR markup', () => {
  it.each(ALL_LANGUAGES)(
    'renders accessible 6-slide carousel, eager slide 1, lazy slides 2-6, and touch-safe dots in %s',
    (language) => {
      const html = renderInLanguage(language, React.createElement(HomeHeroSpotlight));
      const copy = getHeroSpotlightCopy(language);

      expect(html).toContain('data-cockpit-media="true"');
      expect(html).toContain('data-hero-spotlight="true"');
      expect(html).toContain('role="region"');
      expect(html).toContain('aria-roledescription="carousel"');
      expect(html).toContain(`aria-label="${copy.controls.carouselLabel}"`);
      expect(html).toContain('aria-live="off"');
      expect(html).toContain('01 / 06');
      expect(html.match(/loading="eager"/g)).toHaveLength(1);
      expect(html.match(/loading="lazy"/g)).toHaveLength(5);
      expect(html).toContain('<bdi dir="ltr">BRAVO15</bdi>');
      expect(html).toContain('<bdi dir="ltr">10%–15%</bdi>');
      expect(html).toContain('aria-current="true"');
      expect(html.match(/min-h-\[44px\] min-w-\[26px\]/g)).toHaveLength(6);
    }
  );

  it.each(ALL_LANGUAGES)(
    'renders Slide 2 (google-reviews) with external Google link, amber stars, and Bidi isolation in %s',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(HomeHeroSpotlight, { initialIndex: 1 })
      );
      const copy = getHeroSpotlightCopy(language);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);

      expect(html).toContain('data-active-slide="google-reviews"');
      expect(html).toContain('02 / 06');
      expect(html).toContain('data-spotlight-google-stars="true"');
      expect(html).toContain(`href="${FACILITY_INFO.googleReviewsDirectUrl}"`);
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain(copy.controls.opensNewTab);
      expect(html).toContain(`<bdi dir="ltr">${expectedRating} ★</bdi>`);
      expect(html).toContain(`<bdi dir="ltr">${expectedCount}</bdi>`);
      expect(html).toContain('<bdi dir="ltr">SimDream</bdi>');
      expect(html).toContain('<bdi dir="ltr">Google</bdi>');
    }
  );

  it('renders HomeHeroSpotlight alongside the static Crew Club hero callout inside HomeHero', () => {
    const html = renderInLanguage('he', React.createElement(HomeHero));
    expect(html).toContain('data-hero-spotlight="true"');
    expect(html).toContain('data-cockpit-media="true"');
    expect(html).toContain('data-home-crew-club="true"');
  });
});
