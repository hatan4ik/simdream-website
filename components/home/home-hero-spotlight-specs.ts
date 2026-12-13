import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import {
  CURRENCY_BONUS_DAYS,
  CURRENCY_BONUS_MULTIPLIER,
  POINTS_PER_ILS_SPENT,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import {
  ABOUT_SHOWCASE_MEDIA,
  FEAR_OF_FLYING_MEDIA,
  HOME_HERO_MEDIA,
} from '@/lib/media/cockpit-media';
import { formatWholeIls } from '@/lib/utils';

export type HeroSpotlightSlideId =
  | 'offers-birthday-salute'
  | 'google-reviews'
  | 'world-trios'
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

const SALUTE_COUPON_CODE = 'BRAVO15';
const SALUTE_DISCOUNT_PERCENT = 15;

/**
 * Single featured Flight Deck Journal article pinned for Slide 7 without importing
 * the 89 KB full blog slug registry into the home client bundle.
 * `tests/unit/home-hero-spotlight.test.ts` asserts exact parity against the live
 * slug registry and `lib/seo/site-routes.ts` (`blogPostPath`).
 */
export const FEATURED_SPOTLIGHT_BLOG_TRANSLATION_ID = '1d47b886-a23f-43d9-86cc-54bf8ab2513a';
export const FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG = 'does-autopilot-land-alone';
export const FEATURED_SPOTLIGHT_BLOG_SLUGS: LocalizedRecord<string> = {
  he: 'האם-טייס-אוטומטי-נוחת-לבד-תשובה-מהקוקפיט',
  en: 'does-autopilot-land-by-itself-an-answer-from-the-cockpit',
  ru: 'садится-ли-автопилот-сам-ответ-из-кабины-пилотов',
  fr: 'le-pilote-automatique-atterrit-il-seul--la-réponse-depuis-le-cockpit',
  ar: 'هل-يهبط-الطيار-الآلي-بالطائرة-بمفرده-إجابة-من-قمرة-القيادة',
  es: 'aterriza-el-piloto-automático-solo-la-respuesta-desde-la-cabina',
  de: 'landet-ein-autopilot-von-selbst-antwort-aus-dem-cockpit',
};

/**
 * Builds the canonical zero-redirect `/post/...` URL matching `blogPostPath()` in
 * `lib/seo/site-routes.ts` (`he`: `/post/<shortSlug>`, secondary locales: `/post/<lang>/<shortSlug>`).
 */
export function getFeaturedSpotlightBlogHref(language: SupportedLanguage): string {
  const encoded = encodeURIComponent(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG);
  return language === 'he' ? `/post/${encoded}` : `/post/${language}/${encoded}`;
}

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45');
const CAPTAIN_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60');
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90');
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120');

if (!DAYTIME_PKG || !CAPTAIN_PKG || !ULTIMATE_PKG || !GRAND_PKG) {
  throw new Error('HomeHeroSpotlight: required SIMULATOR_PACKAGES entries are missing.');
}

const GIFT_AMOUNTS = GIFT_CARD_DESIGNS.map((design) => design.amountIls);

/** Lightweight client-safe registry tokens interpolated into all 7 locales of the Hero Spotlight. */
export const HERO_SPOTLIGHT_REGISTRY_TOKENS: Readonly<Record<string, string | number>> = {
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
  giftMin: formatWholeIls(Math.min(...GIFT_AMOUNTS)),
  giftMax: formatWholeIls(Math.max(...GIFT_AMOUNTS)),
  guestSeats: DAYTIME_PKG.guestSeats,
};

export const HERO_SPOTLIGHT_CONTROLS: LocalizedRecord<HeroSpotlightControlsCopy> = {
  he: {
    carouselLabel: 'זרקור קוקפיט SimDream — הטבות, ביקורות, מסלולי עולם, סיפורים ומתנות',
    previousSlide: 'לשקופית הקודמת',
    nextSlide: 'לשקופית הבאה',
    pauseRotation: 'השהיית החלפה אוטומטית',
    resumeRotation: 'המשך החלפה אוטומטית',
    goToSlide: 'מעבר לשקופית {index} מתוך {total}',
    opensNewTab: 'נפתח בלשונית חדשה',
  },
  en: {
    carouselLabel: 'SimDream Flight Deck Spotlight — offers, reviews, World Trios, stories, and gifts',
    previousSlide: 'Previous spotlight slide',
    nextSlide: 'Next spotlight slide',
    pauseRotation: 'Pause automatic rotation',
    resumeRotation: 'Resume automatic rotation',
    goToSlide: 'Go to slide {index} of {total}',
    opensNewTab: 'opens in a new tab',
  },
  ru: {
    carouselLabel: 'Витрина кабины SimDream — акции, отзывы, World Trios, статьи и подарки',
    previousSlide: 'Предыдущий слайд',
    nextSlide: 'Следующий слайд',
    pauseRotation: 'Приостановить автопрокрутку',
    resumeRotation: 'Возобновить автопрокрутку',
    goToSlide: 'Перейти к слайду {index} из {total}',
    opensNewTab: 'откроется в новой вкладке',
  },
  fr: {
    carouselLabel: 'À la une du cockpit SimDream — offres, avis, World Trios, récits et cadeaux',
    previousSlide: 'Diapositive précédente',
    nextSlide: 'Diapositive suivante',
    pauseRotation: 'Mettre en pause le défilement',
    resumeRotation: 'Reprendre le défilement',
    goToSlide: 'Aller à la diapositive {index} sur {total}',
    opensNewTab: 's’ouvre dans un nouvel onglet',
  },
  ar: {
    carouselLabel: 'أبرز عروض قمرة قيادة SimDream — العروض، المراجعات، مسارات العالم، المقالات والهدايا',
    previousSlide: 'الشريحة السابقة',
    nextSlide: 'الشريحة التالية',
    pauseRotation: 'إيقاف التبديل التلقائي',
    resumeRotation: 'استئناف التبديل التلقائي',
    goToSlide: 'الانتقال إلى الشريحة {index} من {total}',
    opensNewTab: 'يفتح في علامة تبويب جديدة',
  },
  es: {
    carouselLabel: 'Destacados de cabina SimDream — ofertas, reseñas, World Trios, artículos y regalos',
    previousSlide: 'Diapositiva anterior',
    nextSlide: 'Diapositiva siguiente',
    pauseRotation: 'Pausar rotación automática',
    resumeRotation: 'Reanudar rotación automática',
    goToSlide: 'Ir a la diapositiva {index} de {total}',
    opensNewTab: 'se abre en una pestaña nueva',
  },
  de: {
    carouselLabel: 'SimDream Cockpit-Highlights — Angebote, Bewertungen, World Trios, Stories und Geschenke',
    previousSlide: 'Vorherige Folie',
    nextSlide: 'Nächste Folie',
    pauseRotation: 'Automatischen Wechsel pausieren',
    resumeRotation: 'Automatischen Wechsel fortsetzen',
    goToSlide: 'Zu Folie {index} von {total} wechseln',
    opensNewTab: 'öffnet in einem neuen Tab',
  },
};

const FINAL_APPROACH_STILL_ALT: LocalizedRecord<string> = {
  he: 'תמונת גישת נחיתה אמיתית בשעות בין ערביים מתוך קוקפיט הבואינג 737 MAX של SimDream בתל אביב',
  en: 'Real dusk final approach and runway alignment photographed inside the SimDream Boeing 737 MAX cockpit in Tel Aviv',
  ru: 'Реальный заход на посадку в сумерках, снятый в кабине Boeing 737 MAX SimDream в Тель-Авиве',
  fr: 'Approche finale réelle au crépuscule photographiée dans le cockpit Boeing 737 MAX de SimDream à Tel-Aviv',
  ar: 'مقاربة هبوط حقيقية عند الغسق مصورة داخل قمرة بوينغ 737 MAX في SimDream تل أبيب',
  es: 'Aproximación final real al atardecer fotografiada desde la cabina Boeing 737 MAX de SimDream en Tel Aviv',
  de: 'Echter Endanflug in der Dämmerung fotografiert im SimDream Boeing 737 MAX Cockpit in Tel Aviv',
};

const APPROACH_MEDIA = ABOUT_SHOWCASE_MEDIA[0];
const CAPTAIN_MEDIA = ABOUT_SHOWCASE_MEDIA[1];

export const HERO_SPOTLIGHT_SPECS: readonly {
  readonly id: HeroSpotlightSlideId;
  readonly href: string;
  readonly external?: boolean;
  /** True when the slide href already carries its canonical locale path (e.g. `/post/<lang>/<slug>`). */
  readonly preLocalized?: boolean;
  readonly accent: HeroSpotlightAccent;
  readonly imageSrc: string;
  readonly width: number;
  readonly height: number;
  readonly alt: LocalizedRecord<string>;
}[] = [
  {
    id: 'offers-birthday-salute',
    href: '/offers',
    accent: 'orange',
    imageSrc: HOME_HERO_MEDIA.posterSrc,
    width: HOME_HERO_MEDIA.width,
    height: HOME_HERO_MEDIA.height,
    alt: HOME_HERO_MEDIA.alt,
  },
  {
    id: 'google-reviews',
    href: FACILITY_INFO.googleReviewsDirectUrl,
    external: true,
    accent: 'amber',
    imageSrc: CAPTAIN_MEDIA.posterSrc,
    width: CAPTAIN_MEDIA.width,
    height: CAPTAIN_MEDIA.height,
    alt: CAPTAIN_MEDIA.alt,
  },
  {
    id: 'world-trios',
    href: '/experiences#world-routes',
    accent: 'sky',
    imageSrc: HOME_HERO_MEDIA.posterSrc,
    width: HOME_HERO_MEDIA.width,
    height: HOME_HERO_MEDIA.height,
    alt: HOME_HERO_MEDIA.alt,
  },
  {
    id: 'daytime-special-45',
    href: `/book?package=${DAYTIME_PKG.slug}`,
    accent: 'sky',
    imageSrc: APPROACH_MEDIA.posterSrc,
    width: APPROACH_MEDIA.width,
    height: APPROACH_MEDIA.height,
    alt: FINAL_APPROACH_STILL_ALT,
  },
  {
    id: 'crew-club-loyalty',
    href: '/crew-club',
    accent: 'orange',
    imageSrc: CAPTAIN_MEDIA.posterSrc,
    width: CAPTAIN_MEDIA.width,
    height: CAPTAIN_MEDIA.height,
    alt: CAPTAIN_MEDIA.alt,
  },
  {
    id: 'pro-airline-screening',
    href: '/pro',
    accent: 'sky',
    imageSrc: HOME_HERO_MEDIA.posterSrc,
    width: HOME_HERO_MEDIA.width,
    height: HOME_HERO_MEDIA.height,
    alt: HOME_HERO_MEDIA.alt,
  },
  {
    id: 'cockpit-blog-story',
    href: getFeaturedSpotlightBlogHref('he'),
    preLocalized: true,
    accent: 'sky',
    imageSrc: APPROACH_MEDIA.posterSrc,
    width: APPROACH_MEDIA.width,
    height: APPROACH_MEDIA.height,
    alt: FINAL_APPROACH_STILL_ALT,
  },
  {
    id: 'gifts-vouchers',
    href: '/gifts',
    accent: 'orange',
    imageSrc: FEAR_OF_FLYING_MEDIA.posterSrc,
    width: FEAR_OF_FLYING_MEDIA.width,
    height: FEAR_OF_FLYING_MEDIA.height,
    alt: FEAR_OF_FLYING_MEDIA.alt,
  },
];
