import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getHeroSpotlightCopy } from '@/components/home/home-hero-spotlight-copy';
import {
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
      expect(worldTriosText).toContain('24,000+');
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

  it('never imports heavy offers-data, subscription-passes, or blog-slug-map in client spotlight modules', () => {
    for (const relPath of [
      'components/home/HomeHeroSpotlight.tsx',
      'components/home/hero-spotlight-controller.ts',
      'components/home/home-hero-spotlight-specs.ts',
      'components/home/home-hero-spotlight-copy.ts',
      'components/home/home-hero-spotlight-copy-primary.ts',
      'components/home/home-hero-spotlight-copy-secondary.ts',
    ]) {
      const source = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(source).not.toContain('offers-data');
      expect(source).not.toContain('subscription-passes');
      expect(source).not.toContain('blog-slug-map');
    }
  });
});
