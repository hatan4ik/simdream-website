import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import type { LocalizedRecord } from '@/lib/i18n/languages';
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
  | 'daytime-special-45'
  | 'crew-club-loyalty'
  | 'pro-airline-screening'
  | 'gifts-vouchers';

export type HeroSpotlightAccent = 'sky' | 'orange' | 'amber';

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

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45');
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90');
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120');

if (!DAYTIME_PKG || !ULTIMATE_PKG || !GRAND_PKG) {
  throw new Error('HomeHeroSpotlight: required SIMULATOR_PACKAGES entries are missing.');
}

const GIFT_AMOUNTS = GIFT_CARD_DESIGNS.map((design) => design.amountIls);

/** Lightweight client-safe registry tokens interpolated into all 7 locales of the Hero Spotlight. */
export const HERO_SPOTLIGHT_REGISTRY_TOKENS: Readonly<Record<string, string | number>> = {
  birthdayMin: BIRTHDAY_60M_DISCOUNT_PERCENT,
  birthdayMax: BIRTHDAY_DISCOUNT_PERCENT,
  salutePercent: SALUTE_DISCOUNT_PERCENT,
  saluteCode: SALUTE_COUPON_CODE,
  ultimateMinutes: ULTIMATE_PKG.durationMinutes,
  ultimatePrice: formatWholeIls(ULTIMATE_PKG.priceIls),
  grandMinutes: GRAND_PKG.durationMinutes,
  daytimeMinutes: DAYTIME_PKG.durationMinutes,
  daytimePrice: formatWholeIls(DAYTIME_PKG.priceIls),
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
    carouselLabel: 'זרקור קוקפיט SimDream — הטבות, ביקורות, מסלולי טיסה ומתנות',
    previousSlide: 'לשקופית הקודמת',
    nextSlide: 'לשקופית הבאה',
    pauseRotation: 'השהיית החלפה אוטומטית',
    resumeRotation: 'המשך החלפה אוטומטית',
    goToSlide: 'מעבר לשקופית {index} מתוך {total}',
    opensNewTab: 'נפתח בלשונית חדשה',
  },
  en: {
    carouselLabel: 'SimDream Flight Deck Spotlight — offers, reviews, training, and gifts',
    previousSlide: 'Previous spotlight slide',
    nextSlide: 'Next spotlight slide',
    pauseRotation: 'Pause automatic rotation',
    resumeRotation: 'Resume automatic rotation',
    goToSlide: 'Go to slide {index} of {total}',
    opensNewTab: 'opens in a new tab',
  },
  ru: {
    carouselLabel: 'Витрина кабины SimDream — акции, отзывы, тренажёр PRO и подарки',
    previousSlide: 'Предыдущий слайд',
    nextSlide: 'Следующий слайд',
    pauseRotation: 'Приостановить автопрокрутку',
    resumeRotation: 'Возобновить автопрокрутку',
    goToSlide: 'Перейти к слайду {index} из {total}',
    opensNewTab: 'откроется в новой вкладке',
  },
  fr: {
    carouselLabel: 'À la une du cockpit SimDream — offres, avis, PRO et cadeaux',
    previousSlide: 'Diapositive précédente',
    nextSlide: 'Diapositive suivante',
    pauseRotation: 'Mettre en pause le défilement',
    resumeRotation: 'Reprendre le défilement',
    goToSlide: 'Aller à la diapositive {index} sur {total}',
    opensNewTab: 's’ouvre dans un nouvel onglet',
  },
  ar: {
    carouselLabel: 'أبرز عروض قمرة قيادة SimDream — العروض، المراجعات، التدريب المهني والهدايا',
    previousSlide: 'الشريحة السابقة',
    nextSlide: 'الشريحة التالية',
    pauseRotation: 'إيقاف التبديل التلقائي',
    resumeRotation: 'استئناف التبديل التلقائي',
    goToSlide: 'الانتقال إلى الشريحة {index} من {total}',
    opensNewTab: 'يفتح في علامة تبويب جديدة',
  },
  es: {
    carouselLabel: 'Destacados de cabina SimDream — ofertas, reseñas, PRO y regalos',
    previousSlide: 'Diapositiva anterior',
    nextSlide: 'Diapositiva siguiente',
    pauseRotation: 'Pausar rotación automática',
    resumeRotation: 'Reanudar rotación automática',
    goToSlide: 'Ir a la diapositiva {index} de {total}',
    opensNewTab: 'se abre en una pestaña nueva',
  },
  de: {
    carouselLabel: 'SimDream Cockpit-Highlights — Angebote, Bewertungen, PRO-Training und Geschenke',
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
    id: 'gifts-vouchers',
    href: '/gifts',
    accent: 'orange',
    imageSrc: FEAR_OF_FLYING_MEDIA.posterSrc,
    width: FEAR_OF_FLYING_MEDIA.width,
    height: FEAR_OF_FLYING_MEDIA.height,
    alt: FEAR_OF_FLYING_MEDIA.alt,
  },
];
