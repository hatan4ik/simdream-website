import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import { pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { fillTemplate } from '@/lib/utils';
import { HERO_SPOTLIGHT_SECONDARY_TEMPLATES } from './home-hero-spotlight-copy-secondary';
import { HERO_SPOTLIGHT_PRIMARY_TEMPLATES } from './home-hero-spotlight-copy-primary';
import {
  getFeaturedSpotlightBlogHref,
  HERO_SPOTLIGHT_CONTROLS,
  HERO_SPOTLIGHT_REGISTRY_TOKENS,
  HERO_SPOTLIGHT_SPECS,
  type HeroSpotlightAccent,
  type HeroSpotlightControlsCopy,
  type HeroSpotlightSlideId,
  type HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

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

const DEFAULT_REVIEWS_SUMMARY: HeroSpotlightReviewsInput = {
  overallRating: lastKnownRating.overallRating,
  totalReviewsCount: lastKnownRating.totalReviewsCount,
  directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
};

const REVIEW_COUNT_LOCALES: LocalizedRecord<string> = {
  en: 'en',
  he: 'he-IL',
  ru: 'ru',
  fr: 'fr',
  ar: 'ar-u-nu-latn',
  es: 'es',
  de: 'de-DE',
};

const reviewCountFormatters = new Map<SupportedLanguage, Intl.NumberFormat>();

function formatSpotlightReviewCount(language: SupportedLanguage, count: number): string {
  let formatter = reviewCountFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.NumberFormat(REVIEW_COUNT_LOCALES[language] ?? 'en');
    reviewCountFormatters.set(language, formatter);
  }
  return formatter.format(count);
}

const HERO_SPOTLIGHT_SLIDE_TEMPLATES: LocalizedRecord<
  Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>
> = {
  ...HERO_SPOTLIGHT_PRIMARY_TEMPLATES,
  ...HERO_SPOTLIGHT_SECONDARY_TEMPLATES,
};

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

export function getHeroSpotlightCopy(
  language: SupportedLanguage,
  reviews: HeroSpotlightReviewsInput = DEFAULT_REVIEWS_SUMMARY
): HeroSpotlightCopy {
  const controls = HERO_SPOTLIGHT_CONTROLS[language] ?? HERO_SPOTLIGHT_CONTROLS.en;
  const slideTemplates =
    HERO_SPOTLIGHT_SLIDE_TEMPLATES[language] ?? HERO_SPOTLIGHT_SLIDE_TEMPLATES.en;
  const tokens: Readonly<Record<string, string | number>> = {
    ...HERO_SPOTLIGHT_REGISTRY_TOKENS,
    rating: reviews.overallRating.toFixed(1),
    reviewCount: formatSpotlightReviewCount(language, reviews.totalReviewsCount),
  };

  return {
    controls,
    slides: HERO_SPOTLIGHT_SPECS.map((spec) => {
      const tpl = slideTemplates[spec.id];
      return {
        id: spec.id,
        href: resolveSlideHref(spec.id, spec.href, language, reviews),
        external: Boolean(spec.external),
        preLocalized: Boolean(spec.preLocalized),
        accent: spec.accent,
        imageSrc: spec.imageSrc,
        width: spec.width,
        height: spec.height,
        alt: pickLocalizedMediaText(spec.alt, language),
        tag: fillTemplate(tpl.tag, tokens),
        headline: fillTemplate(tpl.headline, tokens),
        subline: fillTemplate(tpl.subline, tokens),
        cta: fillTemplate(tpl.cta, tokens),
      };
    }),
  };
}
