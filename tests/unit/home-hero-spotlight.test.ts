import { existsSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockPathname = vi.hoisted(() => ({ current: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
  useSearchParams: () => new URLSearchParams(),
}));

import { HomeHero } from '@/components/home/HomeHero';
import { HomeHeroSpotlight } from '@/components/home/HomeHeroSpotlight';
import {
  createSpotlightController,
  SPOTLIGHT_INTERVAL_MS,
} from '@/components/home/hero-spotlight-controller';
import { getHeroSpotlightCopy } from '@/components/home/home-hero-spotlight-copy';
import {
  FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG,
  getFeaturedSpotlightBlogHref,
} from '@/components/home/home-hero-spotlight-specs';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getShortSlugMatch } from '@/lib/data/blog-legacy-slugs';
import { SHORT_SLUG_BY_TID } from '@/lib/data/blog-short-slugs';
import blogSlugMapData from '@/lib/data/blog-slug-map.json';
import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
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
import { blogPostPath } from '@/lib/seo/site-routes';
import { formatWholeIls } from '@/lib/utils';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const FEATURED_SPOTLIGHT_BLOG_TRANSLATION_ID = '1d47b886-a23f-43d9-86cc-54bf8ab2513a';
const FEATURED_SPOTLIGHT_BLOG_SLUGS: Record<Language, string> = {
  he: 'האם-טייס-אוטומטי-נוחת-לבד-תשובה-מהקוקפיט',
  en: 'does-autopilot-land-by-itself-an-answer-from-the-cockpit',
  ru: 'садится-ли-автопилот-сам-ответ-из-кабины-пилотов',
  fr: 'le-pilote-automatique-atterrit-il-seul--la-réponse-depuis-le-cockpit',
  ar: 'هل-يهبط-الطيار-الآلي-بالطائرة-بمفرده-إجابة-من-قمرة-القيادة',
  es: 'aterriza-el-piloto-automático-solo-la-respuesta-desde-la-cabina',
  de: 'landet-ein-autopilot-von-selbst-antwort-aus-dem-cockpit',
};
const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_INDIC_DIGITS_RE = /[\u0660-\u0669]/;
const UNEXPANDED_TOKEN_RE = /\{[a-zA-Z0-9_]+\}/;

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45')!;
const CAPTAIN_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120')!;
const GIFT_MIN_ILS = formatWholeIls(Math.min(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));
const GIFT_MAX_ILS = formatWholeIls(Math.max(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));

const REVIEW_COUNT_LOCALES: Record<Language, string> = {
  en: 'en',
  he: 'he-IL',
  ru: 'ru',
  fr: 'fr',
  ar: 'ar-u-nu-latn',
  es: 'es',
  de: 'de-DE',
};

function formatExpectedCount(language: Language, count: number): string {
  return new Intl.NumberFormat(REVIEW_COUNT_LOCALES[language]).format(count);
}

describe('HomeHeroSpotlight 8-slide × 7-locale registry-derived copy & editorial guards', () => {
  it.each(ALL_LANGUAGES)(
    'interpolates all 8 slides in exact order with live registry values in %s',
    (language) => {
      const copy = getHeroSpotlightCopy(language);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);
      const expectedBlogHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);

      expect(copy.slides).toHaveLength(8);
      expect(copy.slides.map((s) => s.id)).toEqual([
        'offers-birthday-salute',
        'google-reviews',
        'world-trios',
        'daytime-special-45',
        'crew-club-loyalty',
        'pro-airline-screening',
        'cockpit-blog-story',
        'gifts-vouchers',
      ]);
      expect(copy.slides.map((s) => s.href)).toEqual([
        '/offers',
        FACILITY_INFO.googleReviewsDirectUrl,
        '/experiences#world-routes',
        `/book?package=${DAYTIME_PKG.slug}`,
        '/crew-club',
        '/pro',
        expectedBlogHref,
        '/gifts',
      ]);

      const [offers, reviews, worldTrios, daytime, crewClub, pro, blogStory, gifts] = copy.slides;

      const offersText = `${offers.tag} ${offers.headline} ${offers.subline}`;
      expect(offers.external).toBe(false);
      expect(offers.preLocalized).toBe(false);
      expect(offersText).toContain(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%–${BIRTHDAY_DISCOUNT_PERCENT}%`);
      expect(offersText).toContain('BRAVO15');
      expect(offersText).toContain(String(CAPTAIN_PKG.durationMinutes));
      expect(offersText).toContain(String(GRAND_PKG.durationMinutes));
      expect(offersText).toContain(String(ULTIMATE_PKG.durationMinutes));

      const reviewsText = `${reviews.tag} ${reviews.headline} ${reviews.subline} ${reviews.cta}`;
      expect(reviews.external).toBe(true);
      expect(reviews.accent).toBe('amber');
      expect(reviews.imageSrc).toBe('/media/cockpit/captain-mentorship.webp');
      expect(reviewsText).toContain(`${expectedRating} ★`);
      expect(reviewsText).toContain(expectedCount);
      expect(reviewsText).toContain('SimDream');
      expect(reviewsText).toMatch(/Google/i);

      const worldTriosText = `${worldTrios.tag} ${worldTrios.headline} ${worldTrios.subline} ${worldTrios.cta}`;
      expect(worldTrios.external).toBe(false);
      expect(worldTrios.imageSrc).toBe('/media/cockpit/alpine-approach.webp');
      expect(worldTriosText).toContain('World Trio');
      expect(worldTriosText).toContain(String(WORLD_ROUTES_META.length));
      const expectedAirportsCount = language === 'fr' ? '24 000+' : language === 'de' ? '24.000+' : '24,000+';
      expect(worldTriosText).toContain(expectedAirportsCount);
      expect(worldTriosText).toContain(String(CAPTAIN_PKG.durationMinutes));

      const daytimeText = `${daytime.tag} ${daytime.headline} ${daytime.subline}`;
      expect(daytime.imageSrc).toBe('/media/cockpit/final-approach-poster.webp');
      expect(daytimeText).toContain(String(DAYTIME_PKG.durationMinutes));
      expect(daytimeText).toContain(formatWholeIls(DAYTIME_PKG.priceIls));
      expect(daytimeText).toContain('10:00–18:00');
      expect(daytimeText).toContain(String(DAYTIME_PKG.guestSeats));

      const crewText = `${crewClub.tag} ${crewClub.headline} ${crewClub.subline}`;
      expect(crewText).toContain('SimDream');
      expect(crewText).toContain('₪1');
      expect(crewText).toContain(String(POINTS_PER_ILS_SPENT));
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

      const blogText = `${blogStory.tag} ${blogStory.headline} ${blogStory.subline} ${blogStory.cta}`;
      expect(blogStory.external).toBe(false);
      expect(blogStory.preLocalized).toBe(true);
      expect(blogStory.imageSrc).toBe('/media/cockpit/final-approach-poster.webp');
      expect(blogText).toContain('SimDream');

      const giftsText = `${gifts.tag} ${gifts.headline} ${gifts.subline}`;
      expect(gifts.imageSrc).toBe('/media/cockpit/captain-seat-daylight.webp');
      expect(giftsText).toContain('Boeing 737 MAX');
      expect(giftsText).toContain(`${GIFT_MIN_ILS}–${GIFT_MAX_ILS}`);
      expect(giftsText).toContain(String(DAYTIME_PKG.guestSeats));
      expect(giftsText, `Slide 8 (${language}) 2–5 year validity`).not.toMatch(
        /never expires|ללא תפוגה|без срока|sans expiration|بلا انتهاء|sin caducidad|ohne verfall/i
      );
      expect(gifts.tag, `Slide 8 tag (${language}) mentions 2–5 years`).toContain('2–5');

      // Anti-AI-slop, brand, and script purity guard
      const allText = JSON.stringify(copy);
      expect(allText).not.toMatch(/Sim\s+Dream/i);
      expect(allText).not.toMatch(/\bwix\b/i);
      expect(allText).not.toContain('10+');
      expect(allText).not.toContain('בלתי נשכחת');
      expect(allText).not.toContain('עוצרת נשימה');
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

  it('matches live blog-slug-map.json and canonical /post/... paths across all 7 locales', () => {
    const byTid = (blogSlugMapData as { byTranslationId: Record<string, Record<string, string>> })
      .byTranslationId;
    const liveGroup = byTid[FEATURED_SPOTLIGHT_BLOG_TRANSLATION_ID];
    expect(liveGroup).toBeDefined();
    expect(SHORT_SLUG_BY_TID[FEATURED_SPOTLIGHT_BLOG_TRANSLATION_ID]).toBe(
      FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG
    );

    for (const language of ALL_LANGUAGES) {
      const pinnedSlug = FEATURED_SPOTLIGHT_BLOG_SLUGS[language];
      expect(pinnedSlug).toBe(liveGroup[language]);

      const match = getShortSlugMatch(pinnedSlug);
      expect(match, `Missing short-slug mapping for ${language}: ${pinnedSlug}`).toBeDefined();
      expect(match?.shortSlug).toBe(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG);

      const expectedHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);
      const slideHref = getFeaturedSpotlightBlogHref(language);
      expect(slideHref).toBe(expectedHref);
      expect(slideHref).toMatch(
        language === 'he' ? /^\/post\/[a-z0-9-]+$/ : new RegExp(`^/post/${language}/[a-z0-9-]+$`)
      );
      expect(slideHref).not.toMatch(/^\/(en|ru|fr|ar|es|de)\/post\//);
    }
  });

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
});

// ---------------------------------------------------------------------------
// HomeHeroSpotlight controller & SSR markup
// ---------------------------------------------------------------------------

function renderInLanguage(language: Language, element: React.ReactElement): string {
  mockPathname.current = language === 'he' ? '/' : `/${language}`;
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

describe('HomeHeroSpotlight 4500ms 8-slide rotation controller & accessibility triggers', () => {
  afterEach(() => {
    mockPathname.current = '/';
    vi.useRealTimers();
  });

  it('auto-rotates every 4500ms through slides 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 0', () => {
    vi.useFakeTimers();
    expect(SPOTLIGHT_INTERVAL_MS).toBe(4500);

    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(4499);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(1);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    for (const expectedIndex of [2, 3, 4, 5, 6, 7, 0]) {
      vi.advanceTimersByTime(4500);
      expect(controller.getSnapshot().activeIndex).toBe(expectedIndex);
    }

    controller.stop();
  });

  it('pauses on hover, focus, and Pause button toggle, and resumes cleanly', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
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
    const controller = createSpotlightController({ slideCount: 8, reducedMotion: true });
    controller.start();

    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(36000);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.next();
    expect(controller.getSnapshot().activeIndex).toBe(1);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(7);
    controller.goTo(6);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    controller.stop();
  });

  it('resets the 4500ms timer on manual Prev/Next/dot navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();

    vi.advanceTimersByTime(3000);
    controller.goTo(6);
    expect(controller.getSnapshot().activeIndex).toBe(6);
    expect(controller.getSnapshot().lastChangeManual).toBe(true);

    vi.advanceTimersByTime(3000);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    vi.advanceTimersByTime(1500);
    expect(controller.getSnapshot().activeIndex).toBe(7);
    expect(controller.getSnapshot().lastChangeManual).toBe(false);

    controller.stop();
  });
});

describe('HomeHeroSpotlight SSR markup, touch targets, Bidi isolation & localized blog links', () => {
  afterEach(() => {
    mockPathname.current = '/';
  });

  it.each(ALL_LANGUAGES)(
    'renders accessible 8-slide carousel, eager slide 1, lazy slides 2-8, and flex-wrap touch-safe dots in %s',
    (language) => {
      const html = renderInLanguage(language, React.createElement(HomeHeroSpotlight));
      const copy = getHeroSpotlightCopy(language);

      expect(html).toContain('data-cockpit-media="true"');
      expect(html).toContain('data-hero-spotlight="true"');
      expect(html).toContain('role="region"');
      expect(html).toContain('aria-roledescription="carousel"');
      expect(html).toContain(`aria-label="${copy.controls.carouselLabel}"`);
      expect(html).toContain('aria-live="off"');
      expect(html).toContain('01 / 08');
      expect(html.match(/loading="eager"/g)).toHaveLength(1);
      expect(html.match(/loading="lazy"/g)).toHaveLength(7);
      expect(html).toContain('<bdi dir="ltr">BRAVO15</bdi>');
      expect(html).toContain('<bdi dir="ltr">10%–15%</bdi>');
      expect(html).toContain('aria-current="true"');
      expect(html).toContain('flex flex-wrap items-center');
      expect(html.match(/min-h-\[44px\] min-w-\[28px\]/g)).toHaveLength(8);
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
      expect(html).toContain('02 / 08');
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

  it.each(ALL_LANGUAGES)(
    'renders Slide 7 (cockpit-blog-story) with canonical zero-double-prefix /post/... href in %s',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(HomeHeroSpotlight, { initialIndex: 6 })
      );
      const expectedHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);

      expect(html).toContain('data-active-slide="cockpit-blog-story"');
      expect(html).toContain('07 / 08');
      expect(html).toContain(`href="${expectedHref}"`);
      expect(html).not.toMatch(/href="\/(en|ru|fr|ar|es|de)\/post\//);
    }
  );

  it.each(['he', 'ar'] as const)(
    'isolates mixed LTR tokens in <bdi dir="ltr"> across RTL slides in %s',
    (language) => {
      const slide1 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 0 }));
      expect(slide1).toContain('<bdi dir="ltr">60–120</bdi>');
      expect(slide1).toContain('<bdi dir="ltr">BRAVO15</bdi>');

      const slide3 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 2 }));
      expect(slide3).toContain('<bdi dir="ltr">World Trios</bdi>');
      expect(slide3).toContain('<bdi dir="ltr">World Trio</bdi>');
      expect(slide3).toContain('<bdi dir="ltr">24,000+</bdi>');

      const slide4 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 3 }));
      expect(slide4).toContain('<bdi dir="ltr">737 MAX</bdi>');
      expect(slide4).toContain('<bdi dir="ltr">₪490</bdi>');
      expect(slide4).toContain('<bdi dir="ltr">10:00–18:00</bdi>');

      const slide5 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 4 }));
      expect(slide5).toContain('<bdi dir="ltr">SimDream Crew Club</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">Wingman</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">₪50</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">₪100</bdi>');

      const slide6 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 5 }));
      expect(slide6).toContain('<bdi dir="ltr">Raw Data</bdi>');
      expect(slide6).toContain('<bdi dir="ltr">V1</bdi>');
      expect(slide6).toContain('<bdi dir="ltr">ILS</bdi>');

      const slide8 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 7 }));
      expect(slide8).toContain('<bdi dir="ltr">Boeing 737 MAX</bdi>');
      expect(slide8).toContain('<bdi dir="ltr">₪50–₪1,000</bdi>');
    }
  );

  it('renders HomeHeroSpotlight alongside the static Crew Club hero callout inside HomeHero', () => {
    const html = renderInLanguage('he', React.createElement(HomeHero));
    expect(html).toContain('data-hero-spotlight="true"');
    expect(html).toContain('data-cockpit-media="true"');
    expect(html).toContain('data-home-crew-club="true"');
  });
});
