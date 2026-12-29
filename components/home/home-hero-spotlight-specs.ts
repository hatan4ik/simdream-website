import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import { INTL_DATE_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { SupportedLanguage } from '@/lib/i18n/languages';
import {
  CURRENCY_BONUS_DAYS,
  CURRENCY_BONUS_MULTIPLIER,
  POINTS_PER_ILS_SPENT,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { HOME_SPOTLIGHT_EDITORIAL } from '@/lib/media/home-editorial-media';
import { fillTemplate, formatWholeIls } from '@/lib/utils';

export type HeroSpotlightSlideId =
  | 'offers-birthday-salute'
  | 'google-reviews'
  | 'world-trios'
  | 'world-tour-80'
  | 'daytime-special-45'
  | 'crew-club-loyalty'
  | 'pro-airline-screening'
  | 'cockpit-blog-story'
  | 'gifts-vouchers';

export type HeroSpotlightAccent = 'sky' | 'orange' | 'amber';

export interface HeroSpotlightSlideTemplate {
  readonly tag: string;
  readonly headline: string;
  readonly subline: string;
  readonly cta: string;
}

export interface HeroSpotlightControlsCopy {
  readonly carouselLabel: string;
  readonly previousSlide: string;
  readonly nextSlide: string;
  readonly pauseRotation: string;
  readonly resumeRotation: string;
  /** Interpolates `{index}` (1-based) and `{total}`. */
  readonly goToSlide: string;
  readonly opensNewTab: string;
}

/**
 * Single-locale JSON-serializable payload emitted to
 * `public/data/i18n/ns/hero-spotlight/<lang>.json`.
 */
export interface HeroSpotlightNamespaceCopy {
  readonly controls: HeroSpotlightControlsCopy;
  readonly slides: Readonly<Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>>;
  readonly alts: Readonly<Record<HeroSpotlightSlideId, string>>;
}

interface HeroSpotlightReviewsInput {
  readonly overallRating: number;
  readonly totalReviewsCount: number;
  readonly directReviewsUrl: string;
}

interface HeroSpotlightSlide {
  readonly id: HeroSpotlightSlideId;
  readonly href: string;
  readonly external: boolean;
  readonly preLocalized: boolean;
  readonly accent: HeroSpotlightAccent;
  readonly imageSrc: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly tag: string;
  readonly headline: string;
  readonly subline: string;
  readonly cta: string;
}

interface HeroSpotlightCopy {
  readonly controls: HeroSpotlightControlsCopy;
  readonly slides: readonly HeroSpotlightSlide[];
}

const SALUTE_COUPON_CODE = 'BRAVO15';
const SALUTE_DISCOUNT_PERCENT = 15;

/**
 * Single featured Flight Deck Journal article pinned for Slide 8 without importing
 * the 89 KB full blog slug registry into the home client bundle.
 * `tests/unit/home-hero-spotlight.test.ts` asserts exact parity against the live
 * slug registry and `lib/seo/site-routes.ts` (`blogPostPath`).
 */
export const FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG = 'does-autopilot-land-alone';

/**
 * Builds the canonical zero-redirect `/post/...` URL matching `blogPostPath()` in
 * `lib/seo/site-routes.ts` (`he`: `/post/<shortSlug>`, secondary locales: `/post/<lang>/<shortSlug>`).
 */
export function getFeaturedSpotlightBlogHref(language: SupportedLanguage): string {
  const encoded = encodeURIComponent(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG);
  return language === 'he' ? `/post/${encoded}` : `/post/${language}/${encoded}`;
}

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45');
const DISCOVERY_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-discovery-30');
const CAPTAIN_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60');
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90');
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120');

if (!DISCOVERY_PKG || !DAYTIME_PKG || !CAPTAIN_PKG || !ULTIMATE_PKG || !GRAND_PKG) {
  throw new Error('HomeHeroSpotlight: required SIMULATOR_PACKAGES entries are missing.');
}

const GIFT_AMOUNTS = GIFT_CARD_DESIGNS.map((design) => design.amountIls);
const CERT_AMOUNTS = [DISCOVERY_PKG.priceIls, CAPTAIN_PKG.priceIls, ULTIMATE_PKG.priceIls, GRAND_PKG.priceIls];

/** Lightweight client-safe registry tokens interpolated into the active locale of the Hero Spotlight. */
const HERO_SPOTLIGHT_REGISTRY_TOKENS: Readonly<Record<string, string | number>> = {
  birthdayMin: BIRTHDAY_60M_DISCOUNT_PERCENT,
  birthdayMax: BIRTHDAY_DISCOUNT_PERCENT,
  salutePercent: SALUTE_DISCOUNT_PERCENT,
  saluteCode: SALUTE_COUPON_CODE,
  captainMinutes: CAPTAIN_PKG.durationMinutes,
  ultimateMinutes: ULTIMATE_PKG.durationMinutes,
  grandMinutes: GRAND_PKG.durationMinutes,
  daytimeMinutes: DAYTIME_PKG.durationMinutes,
  daytimePrice: formatWholeIls(DAYTIME_PKG.priceIls),
  worldTrioCount: WORLD_ROUTES_META.length,
  pointsPerIls: POINTS_PER_ILS_SPENT,
  currencyMultiplier: CURRENCY_BONUS_MULTIPLIER,
  currencyDays: CURRENCY_BONUS_DAYS,
  wingmanFriend: formatWholeIls(WINGMAN_FRIEND_PROMO_ILS),
  wingmanReferrer: formatWholeIls(WINGMAN_REFERRER_GIFTCARD_ILS),
  certMin: formatWholeIls(Math.min(...CERT_AMOUNTS)),
  certMax: formatWholeIls(Math.max(...CERT_AMOUNTS)),
  giftMin: formatWholeIls(Math.min(...GIFT_AMOUNTS)),
  giftMax: formatWholeIls(Math.max(...GIFT_AMOUNTS)),
  guestSeats: DAYTIME_PKG.guestSeats,
};

const DEFAULT_REVIEWS_SUMMARY: HeroSpotlightReviewsInput = {
  overallRating: lastKnownRating.overallRating,
  totalReviewsCount: lastKnownRating.totalReviewsCount,
  directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
};

const reviewCountFormatters = new Map<SupportedLanguage, Intl.NumberFormat>();

function formatSpotlightReviewCount(language: SupportedLanguage, count: number): string {
  let formatter = reviewCountFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.NumberFormat(INTL_DATE_LOCALES[language] ?? INTL_DATE_LOCALES.en);
    reviewCountFormatters.set(language, formatter);
  }
  return formatter.format(count);
}

const ALPINE_APPROACH_SPEC = {
  imageSrc: '/media/cockpit/alpine-approach.webp',
  width: 1600,
  height: 901,
} as const;

const FINAL_APPROACH_SPEC = {
  imageSrc: '/media/cockpit/final-approach-poster.webp',
  width: 848,
  height: 478,
} as const;

const CAPTAIN_MENTORSHIP_SPEC = {
  imageSrc: '/media/cockpit/captain-mentorship.webp',
  width: 1200,
  height: 900,
} as const;

const CAPTAIN_SEAT_DAYLIGHT_SPEC = {
  imageSrc: '/media/cockpit/captain-seat-daylight.webp',
  width: 1200,
  height: 900,
} as const;

const HERO_SPOTLIGHT_SPECS: readonly {
  readonly id: HeroSpotlightSlideId;
  readonly href: string;
  readonly external?: boolean;
  /** True when the slide href already carries its canonical locale path (e.g. `/post/<lang>/<slug>`). */
  readonly preLocalized?: boolean;
  readonly accent: HeroSpotlightAccent;
  readonly imageSrc: string;
  readonly width: number;
  readonly height: number;
}[] = [
  {
    id: 'offers-birthday-salute',
    href: '/offers',
    accent: 'orange',
    ...ALPINE_APPROACH_SPEC,
  },
  {
    id: 'google-reviews',
    href: FACILITY_INFO.googleReviewsDirectUrl,
    external: true,
    accent: 'amber',
    ...CAPTAIN_MENTORSHIP_SPEC,
  },
  {
    id: 'world-trios',
    href: '/experiences#world-routes',
    accent: 'sky',
    ...HOME_SPOTLIGHT_EDITORIAL.worldTrios,
  },
  {
    id: 'world-tour-80',
    href: '/experiences?category=world-tour',
    accent: 'sky',
    ...HOME_SPOTLIGHT_EDITORIAL.worldTour,
  },
  {
    id: 'daytime-special-45',
    href: `/book?package=${DAYTIME_PKG.slug}`,
    accent: 'sky',
    ...FINAL_APPROACH_SPEC,
  },
  {
    id: 'crew-club-loyalty',
    href: '/crew-club',
    accent: 'orange',
    ...HOME_SPOTLIGHT_EDITORIAL.crewClub,
  },
  {
    id: 'pro-airline-screening',
    href: '/pro',
    accent: 'sky',
    ...HOME_SPOTLIGHT_EDITORIAL.proIfr,
  },
  {
    id: 'cockpit-blog-story',
    href: getFeaturedSpotlightBlogHref('he'),
    preLocalized: true,
    accent: 'sky',
    ...HOME_SPOTLIGHT_EDITORIAL.journal,
  },
  {
    id: 'gifts-vouchers',
    href: '/gifts',
    accent: 'orange',
    ...CAPTAIN_SEAT_DAYLIGHT_SPEC,
  },
];

function resolveSlideHref(
  id: HeroSpotlightSlideId,
  defaultHref: string,
  language: SupportedLanguage,
  reviews: HeroSpotlightReviewsInput
): string {
  if (id === 'google-reviews') return reviews.directReviewsUrl;
  if (id === 'cockpit-blog-story') return getFeaturedSpotlightBlogHref(language);
  return defaultHref;
}

/**
 * Pure client-safe builder that interpolates registry tokens & live Google review
 * stats into a single-locale `HeroSpotlightNamespaceCopy` slice.
 */
export function buildHeroSpotlightCopy(
  language: SupportedLanguage,
  namespaceCopy: HeroSpotlightNamespaceCopy,
  reviews: HeroSpotlightReviewsInput = DEFAULT_REVIEWS_SUMMARY
): HeroSpotlightCopy {
  const tokens: Readonly<Record<string, string | number>> = {
    ...HERO_SPOTLIGHT_REGISTRY_TOKENS,
    rating: reviews.overallRating.toFixed(1),
    reviewCount: formatSpotlightReviewCount(language, reviews.totalReviewsCount),
  };

  return {
    controls: namespaceCopy.controls,
    slides: HERO_SPOTLIGHT_SPECS.map((spec) => {
      const tpl = namespaceCopy.slides[spec.id];
      return {
        id: spec.id,
        href: resolveSlideHref(spec.id, spec.href, language, reviews),
        external: Boolean(spec.external),
        preLocalized: Boolean(spec.preLocalized),
        accent: spec.accent,
        imageSrc: spec.imageSrc,
        width: spec.width,
        height: spec.height,
        alt: namespaceCopy.alts[spec.id],
        tag: fillTemplate(tpl.tag, tokens),
        headline: fillTemplate(tpl.headline, tokens),
        subline: fillTemplate(tpl.subline, tokens),
        cta: fillTemplate(tpl.cta, tokens),
      };
    }),
  };
}
