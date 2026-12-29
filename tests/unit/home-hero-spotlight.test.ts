import { existsSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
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
import { HERO_SPOTLIGHT_NAMESPACE_COPY } from '@/components/home/home-hero-spotlight-copy';
import {
  buildHeroSpotlightCopy,
  FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG,
  getFeaturedSpotlightBlogHref,
} from '@/components/home/home-hero-spotlight-specs';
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
import {
  ALL_LANGUAGES,
  ARABIC_RE,
  EASTERN_ARABIC_DIGITS_RE,
  HEBREW_RE,
  renderInLanguage as renderWithLocale,
} from './_support/i18n-helpers';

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
const UNEXPANDED_TOKEN_RE = /\{[a-zA-Z0-9_]+\}/;

const [DAYTIME_PKG, CAPTAIN_PKG, ULTIMATE_PKG, GRAND_PKG] = (['pkg-promo-45', 'pkg-captain-60', 'pkg-ultimate-90', 'pkg-grand-120'] as const).map(
  (id) => SIMULATOR_PACKAGES.find((p) => p.id === id)!
);
const GIFT_MIN_ILS = formatWholeIls(Math.min(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));
const GIFT_MAX_ILS = formatWholeIls(Math.max(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));
const REVIEW_COUNT_LOCALES: Record<Language, string> = { en: 'en', he: 'he-IL', ru: 'ru', fr: 'fr', ar: 'ar-u-nu-latn', es: 'es', de: 'de-DE' };
const formatExpectedCount = (language: Language, count: number) => new Intl.NumberFormat(REVIEW_COUNT_LOCALES[language]).format(count);

describe('HomeHeroSpotlight 9-slide × 7-locale registry-derived copy & editorial guards', () => {
  it.each(ALL_LANGUAGES)(
    'interpolates all 9 slides in exact order with live registry values and dynamic rating snapshot in %s',
    (language) => {
      const copy = buildHeroSpotlightCopy(language, HERO_SPOTLIGHT_NAMESPACE_COPY[language]);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);
      const expectedBlogHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);

      expect(copy.slides.map((s) => s.id)).toEqual([
        'offers-birthday-salute', 'google-reviews', 'world-trios', 'world-tour-80', 'daytime-special-45',
        'crew-club-loyalty', 'pro-airline-screening', 'cockpit-blog-story', 'gifts-vouchers',
      ]);
      expect(copy.slides.map((s) => s.href)).toEqual([
        '/offers', FACILITY_INFO.googleReviewsDirectUrl, '/experiences#world-routes', '/experiences?category=world-tour',
        `/book?package=${DAYTIME_PKG.slug}`, '/crew-club', '/pro', expectedBlogHref, '/gifts',
      ]);

      const expectedAirportsCount = language === 'fr' ? '24 000+' : language === 'ru' ? '24 000' : language === 'de' ? '24.000+' : '24,000+';
      const expectedWorldTrioLabel = language === 'ru' ? 'Три аэропорта' : 'World Trio';
      const slideExpectations: Array<[number, string[], Partial<(typeof copy.slides)[number]>?, RegExp[]?]> = [
        [0, [`${BIRTHDAY_60M_DISCOUNT_PERCENT}%–${BIRTHDAY_DISCOUNT_PERCENT}%`, 'BRAVO15', String(CAPTAIN_PKG.durationMinutes), String(GRAND_PKG.durationMinutes), String(ULTIMATE_PKG.durationMinutes)], { external: false, preLocalized: false }],
        [1, [`${expectedRating} ★`, expectedCount, 'SimDream'], { external: true, accent: 'amber', imageSrc: '/media/cockpit/captain-mentorship.webp' }, [/Google/i]],
        [2, [expectedWorldTrioLabel, String(WORLD_ROUTES_META.length), expectedAirportsCount, String(CAPTAIN_PKG.durationMinutes)], { external: false, imageSrc: '/media/home/spotlight-world-trios.webp' }],
        [3, ['Boeing 737 MAX 8', '80', '10', String(GRAND_PKG.durationMinutes)], { external: false, accent: 'sky', imageSrc: '/media/home/spotlight-world-tour.webp' }],
        [4, [String(DAYTIME_PKG.durationMinutes), formatWholeIls(DAYTIME_PKG.priceIls), '10:00–18:00', String(DAYTIME_PKG.guestSeats)], { imageSrc: '/media/cockpit/final-approach-poster.webp' }],
        [5, ['SimDream', '₪1', String(POINTS_PER_ILS_SPENT), `${CURRENCY_BONUS_MULTIPLIER}×`, String(CURRENCY_BONUS_DAYS), formatWholeIls(WINGMAN_FRIEND_PROMO_ILS), formatWholeIls(WINGMAN_REFERRER_GIFTCARD_ILS)], { imageSrc: '/media/home/spotlight-crew-club.webp' }],
        [6, ['PRO', 'Raw Data', 'V1', 'ILS', 'EL AL · Arkia · Ryanair'], { imageSrc: '/media/home/spotlight-pro-ifr.webp' }],
        [7, ['SimDream'], { external: false, preLocalized: true, imageSrc: '/media/home/spotlight-journal.webp' }],
        [8, ['Boeing 737 MAX', `${GIFT_MIN_ILS}–${GIFT_MAX_ILS}`, String(DAYTIME_PKG.guestSeats)], { imageSrc: '/media/cockpit/captain-seat-daylight.webp' }],
      ];

      for (const [index, contains, attrs, matches] of slideExpectations) {
        const slide = copy.slides[index]!;
        const text = `${slide.tag} ${slide.headline} ${slide.subline} ${slide.cta}`;
        if (attrs) expect(slide, `${language}[${index}]`).toMatchObject(attrs);
        for (const token of contains) expect(text, `${language}[${index}]`).toContain(token);
        for (const re of matches ?? []) expect(text, `${language}[${index}]`).toMatch(re);
      }
      const gifts = copy.slides[8]!;
      expect(`${gifts.tag} ${gifts.headline} ${gifts.subline}`, `Slide 8 (${language}) 2–5 year validity`).not.toMatch(
        /never expires|ללא תפוגה|без срока|sans expiration|بلا انتهاء|sin caducidad|ohne verfall/i
      );
      expect(gifts.tag, `Slide 8 tag (${language}) mentions 2–5 years`).toContain('2–5');

      // Anti-AI-slop, brand, and script purity guard
      const allText = JSON.stringify(copy);
      for (const re of [/Sim\s+Dream/i, /\bwix\b/i, /Discounted Promotion/i]) expect(allText).not.toMatch(re);
      for (const bad of ['10+', 'בלתי נשכחת', 'עוצרת נשימה', 'נטו']) expect(allText).not.toContain(bad);
      expect(JSON.stringify(copy.slides)).not.toMatch(UNEXPANDED_TOKEN_RE);
      expect(copy.controls.goToSlide).toContain('{index}');
      expect(copy.controls.goToSlide).toContain('{total}');
      expect(copy.controls.opensNewTab.length).toBeGreaterThan(3);

      if (language !== 'he') expect(HEBREW_RE.test(allText)).toBe(false);
      if (language !== 'ar') expect(ARABIC_RE.test(allText)).toBe(false);
      if (language === 'ar') expect(EASTERN_ARABIC_DIGITS_RE.test(allText)).toBe(false);

      // Dynamic live-rating snapshot interpolation
      const liveSnapshot = { overallRating: 4.9, totalReviewsCount: 1234, directReviewsUrl: 'https://maps.google.example/simdream-reviews' };
      const reviewsSlide = buildHeroSpotlightCopy(language, HERO_SPOTLIGHT_NAMESPACE_COPY[language], liveSnapshot).slides[1]!;
      expect(reviewsSlide).toMatchObject({ id: 'google-reviews', href: liveSnapshot.directReviewsUrl });
      expect(reviewsSlide.tag).toContain('4.9 ★');
      expect(reviewsSlide.headline).toContain('4.9 ★');
      expect(reviewsSlide.headline).toContain(formatExpectedCount(language, liveSnapshot.totalReviewsCount));
      if (language === 'ar') {
        expect(EASTERN_ARABIC_DIGITS_RE.test(reviewsSlide.headline)).toBe(false);
        expect(reviewsSlide.headline).toContain('1,234');
      }
    }
  );

  it('matches live blog-slug-map.json and canonical /post/... paths across all 7 locales', async () => {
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

      const match = await getShortSlugMatch(pinnedSlug);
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

  it('uses 9 unique approved local WebPs that pass isApprovedMediaUrl() and exist on disk', () => {
    const { slides } = buildHeroSpotlightCopy('en', HERO_SPOTLIGHT_NAMESPACE_COPY.en);
    const seen = new Set<string>();
    for (const slide of slides) {
      expect(isApprovedMediaUrl(slide.imageSrc), slide.imageSrc).toBe(true);
      expect(seen.has(slide.imageSrc), `Duplicate spotlight image ${slide.imageSrc}`).toBe(false);
      seen.add(slide.imageSrc);
      expect(slide.imageSrc).not.toMatch(/\.gif/i);
      expect(slide.imageSrc).not.toMatch(/^\/gift-cards\//i);
      expect(slide.width).toBeGreaterThan(0);
      expect(slide.height).toBeGreaterThan(0);
      const diskPath = join(process.cwd(), 'public', slide.imageSrc.slice(1));
      expect(existsSync(diskPath), `Missing image ${slide.imageSrc}`).toBe(true);
    }
    expect(seen.size).toBe(slides.length);
  });
});

// ---------------------------------------------------------------------------
// HomeHeroSpotlight controller & SSR markup
// ---------------------------------------------------------------------------

function renderInLanguage(language: Language, element: React.ReactElement): string {
  mockPathname.current = language === 'he' ? '/' : `/${language}`;
  return renderWithLocale(language, element);
}

const spotlightHtmlCache = new Map<string, string>();
function spotlightHtml(language: Language, initialIndex = 0): string {
  const key = `${language}:${initialIndex}`;
  let html = spotlightHtmlCache.get(key);
  if (html === undefined) {
    html = renderInLanguage(language, React.createElement(HomeHeroSpotlight, initialIndex ? { initialIndex } : undefined));
    spotlightHtmlCache.set(key, html);
  }
  return html;
}

describe('HomeHeroSpotlight 4500ms rotation controller & accessibility triggers', () => {
  afterEach(() => {
    mockPathname.current = '/';
    vi.useRealTimers();
  });

  const advanceAndExpect = (
    controller: ReturnType<typeof createSpotlightController>,
    ms: number,
    activeIndex: number,
    extra?: Partial<ReturnType<typeof controller.getSnapshot>>
  ) => {
    vi.advanceTimersByTime(ms);
    expect(controller.getSnapshot()).toMatchObject({ activeIndex, ...extra });
  };

  it('auto-rotates every 4500ms through slides 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 0', () => {
    vi.useFakeTimers();
    expect(SPOTLIGHT_INTERVAL_MS).toBe(4500);
    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    advanceAndExpect(controller, 4499, 0);
    advanceAndExpect(controller, 1, 1);
    for (const expectedIndex of [2, 3, 4, 5, 6, 7, 0]) advanceAndExpect(controller, 4500, expectedIndex);
    controller.stop();
  });

  it('pauses on hover, focus, and Pause button toggle, and resumes cleanly', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();

    controller.setHovered(true);
    advanceAndExpect(controller, 13500, 0, { isAutoRotating: false });
    controller.setHovered(false);
    advanceAndExpect(controller, 4500, 1, { isAutoRotating: true });

    controller.setFocusWithin(true);
    advanceAndExpect(controller, 9000, 1, { isAutoRotating: false });
    controller.setFocusWithin(false);
    advanceAndExpect(controller, 4500, 2);

    controller.togglePause();
    advanceAndExpect(controller, 9000, 2, { isUserPaused: true, isAutoRotating: false });
    controller.togglePause();
    advanceAndExpect(controller, 4500, 3, { isUserPaused: false, isAutoRotating: true });
    controller.stop();
  });

  it('stays static on slide 0 under prefers-reduced-motion: reduce while allowing manual navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8, reducedMotion: true });
    controller.start();

    advanceAndExpect(controller, 36000, 0, { isAutoRotating: false });
    controller.next();
    expect(controller.getSnapshot().activeIndex).toBe(1);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(7);
    controller.goTo(6);
    advanceAndExpect(controller, 9000, 6);
    controller.stop();
  });

  it('resets the 4500ms timer on manual Prev/Next/dot navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();

    vi.advanceTimersByTime(3000);
    controller.goTo(6);
    expect(controller.getSnapshot()).toMatchObject({ activeIndex: 6, lastChangeManual: true });
    advanceAndExpect(controller, 3000, 6);
    advanceAndExpect(controller, 1500, 7, { lastChangeManual: false });
    controller.stop();
  });
});

describe('HomeHeroSpotlight SSR markup, touch targets, Bidi isolation & localized blog links', () => {
  afterEach(() => {
    mockPathname.current = '/';
  });

  it.each(ALL_LANGUAGES)(
    'renders accessible 9-slide carousel, Slide 2 Google reviews, Slide 4 80-Day World Tour, and Slide 8 canonical /post/... href in %s',
    (language) => {
      const slide1 = spotlightHtml(language, 0);
      const copy = buildHeroSpotlightCopy(language, HERO_SPOTLIGHT_NAMESPACE_COPY[language]);
      expect(slide1).toContain('data-cockpit-media="true"');
      expect(slide1).toContain('data-hero-spotlight="true"');
      expect(slide1).toContain('role="region"');
      expect(slide1).toContain('aria-roledescription="carousel"');
      expect(slide1).toContain(`aria-label="${copy.controls.carouselLabel}"`);
      expect(slide1).toContain('aria-live="off"');
      expect(slide1).toContain('01 / 09');
      expect(slide1.match(/loading="eager"/g)).toHaveLength(1);
      // Unvisited slides stay unmounted on initial SSR so hidden opacity-0 images never contend with Slide 0 LCP.
      expect(slide1.match(/loading="lazy"/g) ?? []).toHaveLength(0);
      expect(slide1).toContain('<bdi dir="ltr">BRAVO15</bdi>');
      expect(slide1).toContain('<bdi dir="ltr">10%–15%</bdi>');
      expect(slide1).toContain('aria-current="true"');
      expect(slide1).toContain('flex flex-wrap items-center');
      expect(slide1.match(/min-h-\[44px\] min-w-\[28px\]/g)).toHaveLength(9);

      const slide2 = spotlightHtml(language, 1);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);
      expect(slide2).toContain('data-active-slide="google-reviews"');
      expect(slide2).toContain('02 / 09');
      expect(slide2).toContain('data-spotlight-google-stars="true"');
      expect(slide2).toContain(`href="${FACILITY_INFO.googleReviewsDirectUrl}"`);
      expect(slide2).toContain('target="_blank"');
      expect(slide2).toContain('rel="noopener noreferrer"');
      expect(slide2).toContain(copy.controls.opensNewTab);
      expect(slide2).toContain(`<bdi dir="ltr">${expectedRating} ★</bdi>`);
      expect(slide2).toContain(`<bdi dir="ltr">${expectedCount}</bdi>`);
      expect(slide2).toContain('<bdi dir="ltr">SimDream</bdi>');
      expect(slide2).toContain('<bdi dir="ltr">Google</bdi>');

      const slide4 = spotlightHtml(language, 3);
      expect(slide4).toContain('data-active-slide="world-tour-80"');
      expect(slide4).toContain('04 / 09');
      expect(slide4).toContain('/experiences?category=world-tour');

      const slide8 = spotlightHtml(language, 7);
      const expectedHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);
      expect(slide8).toContain('data-active-slide="cockpit-blog-story"');
      expect(slide8).toContain('08 / 09');
      expect(slide8).toContain(`href="${expectedHref}"`);
      expect(slide8).not.toMatch(/href="\/(en|ru|fr|ar|es|de)\/post\//);
    }
  );

  const RTL_BIDI_TOKENS: readonly [index: number, tokens: readonly string[]][] = [
    [0, ['60–120', 'BRAVO15']],
    [2, ['World Trios', 'World Trio', '24,000+']],
    [3, ['Boeing 737 MAX']],
    [4, ['737 MAX', '₪490', '10:00–18:00']],
    [5, ['SimDream Crew Club', 'Wingman', '₪50', '₪100']],
    [6, ['Raw Data', 'V1', 'ILS']],
    [8, ['Boeing 737 MAX', '₪50–₪1,000']],
  ];

  it.each(['he', 'ar'] as const)(
    'isolates mixed LTR tokens in <bdi dir="ltr"> across RTL slides in %s',
    (language) => {
      for (const [index, tokens] of RTL_BIDI_TOKENS) {
        const html = spotlightHtml(language, index);
        for (const token of tokens) expect(html, `${language} slide ${index + 1}`).toContain(`<bdi dir="ltr">${token}</bdi>`);
      }
    }
  );

  it('renders HomeHeroSpotlight alongside the static Crew Club hero callout inside HomeHero', () => {
    const html = renderInLanguage('he', React.createElement(HomeHero));
    expect(html).toContain('data-hero-spotlight="true"');
    expect(html).toContain('data-cockpit-media="true"');
    expect(html).toContain('data-home-crew-club="true"');
  });
});
