import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import { pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { fillTemplate } from '@/lib/utils';
import {
  HERO_SPOTLIGHT_CONTROLS,
  HERO_SPOTLIGHT_REGISTRY_TOKENS,
  HERO_SPOTLIGHT_SPECS,
  type HeroSpotlightAccent,
  type HeroSpotlightControlsCopy,
  type HeroSpotlightSlideId,
} from './home-hero-spotlight-specs';

interface HeroSpotlightSlideTemplate {
  readonly tag: string;
  readonly headline: string;
  readonly subline: string;
  readonly cta: string;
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
  he: {
    'offers-birthday-salute': {
      tag: 'עד {birthdayMax}% הנחה',
      headline: 'יום הולדת ({birthdayMin}%–{birthdayMax}%) ומצדיעים לגיבורים ({saluteCode})',
      subline: 'טסים בחודש יום ההולדת או מנצלים {salutePercent}% הנחה על אתגר קברניטים ל-{ultimateMinutes} דקות (רגיל {ultimatePrice}) למשרתי הביטחון וההצלה.',
      cta: 'לכל ההטבות',
    },
    'google-reviews': {
      tag: 'דירוג {rating} ★ ב-Google',
      headline: 'אלפי טיסות בתל אביב — דירוג {rating} ★ מ-{reviewCount} ביקורות מאומתות ב-Google',
      subline: 'טייסים ליום אחד, משפחות וטייסים מקצועיים — כולם יוצאים מהקוקפיט של SimDream עם חיוך',
      cta: 'לביקורות ב-Google',
    },
    'daytime-special-45': {
      tag: 'מבצע צהריים · א׳–ג׳',
      headline: 'טיסת Boeing 737 MAX ל-{daytimeMinutes} דקות ב-{daytimePrice}',
      subline: 'בימים ראשון–שלישי 10:00–18:00, בליווי קברניט תעופה פעיל ועד {guestSeats} מושבי משקיפים בתא הטייס ללא עלות.',
      cta: 'להזמנת טיסת צהריים',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} נקודת טיסה, ללא תפוגה לעולם',
      subline: 'צבירה כפולה ({currencyMultiplier}×) בחזרה תוך {currencyDays} יום, ותוכנית Wingman: {wingmanFriend} לחבר ו-{wingmanReferrer} כרטיס מתנה לכם.',
      cta: 'למועדון הצוות',
    },
    'pro-airline-screening': {
      tag: 'הכנה למיוני תעופה PRO',
      headline: 'Raw Data, תקלת מנוע ב-V1 וגישות ILS אחד על אחד',
      subline: 'אימון ממוקד למבחני סימולטור ב-EL AL · Arkia · Ryanair בבלוקים של {ultimateMinutes} ו-{grandMinutes} דקות.',
      cta: 'לאימוני PRO',
    },
    'gifts-vouchers': {
      tag: 'מתנה מתא הטייס',
      headline: 'העניקו טיסת Boeing 737 MAX בלתי נשכחת',
      subline: 'שוברי מתנה אישיים וכרטיסי מתנה דיגיטליים ({giftMin}–{giftMax}) במשלוח מיידי, כולל עד {guestSeats} מושבי משקיפים חינם.',
      cta: 'לשוברי מתנה',
    },
  },
  en: {
    'offers-birthday-salute': {
      tag: 'Up to {birthdayMax}% Off',
      headline: 'Birthday ({birthdayMin}%–{birthdayMax}%) & Saluting Our Heroes ({saluteCode})',
      subline: 'Celebrate in your birthday month or apply {saluteCode} for {salutePercent}% off the {ultimateMinutes}-min Captains’ Challenge (regular {ultimatePrice}).',
      cta: 'Explore all offers',
    },
    'google-reviews': {
      tag: '{rating} ★ RATED ON GOOGLE',
      headline: 'Thousands of flights flown — rated {rating} ★ across {reviewCount} Google reviews',
      subline: 'First-time flyers, families, and airline pilots — verified five-star cockpit sessions at SimDream',
      cta: 'Read Google Reviews',
    },
    'daytime-special-45': {
      tag: 'Daytime Special · Sun–Tue',
      headline: '{daytimeMinutes}-min Boeing 737 MAX Flight for {daytimePrice}',
      subline: 'Available Sun–Tue 10:00–18:00 with an active airline captain beside you and up to {guestSeats} free cockpit jumpseats.',
      cta: 'Book Daytime Special',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} Flight Point — Never Expires',
      subline: 'Earn {currencyMultiplier}× points when returning within {currencyDays} days, plus Wingman rewards: {wingmanFriend} for your friend, {wingmanReferrer} gift card for you.',
      cta: 'Join Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO Airline Screening Prep',
      headline: 'Raw Data, V1 Engine-Out & ILS 1-on-1',
      subline: 'Targeted simulator checkride prep for EL AL · Arkia · Ryanair in dedicated {ultimateMinutes}-min and {grandMinutes}-min blocks.',
      cta: 'Explore PRO training',
    },
    'gifts-vouchers': {
      tag: 'Flight Deck Gifts',
      headline: 'Gift a Boeing 737 MAX Flight Experience',
      subline: 'Named Gift Certificates & Digital Gift Cards ({giftMin}–{giftMax}) with instant delivery and up to {guestSeats} free cockpit jumpseats.',
      cta: 'Shop flight gifts',
    },
  },
  ru: {
    'offers-birthday-salute': {
      tag: 'Скидка до {birthdayMax}%',
      headline: 'День рождения ({birthdayMin}%–{birthdayMax}%) и «Чествуем героев» ({saluteCode})',
      subline: 'Летайте в месяц дня рождения или примените {saluteCode}: {salutePercent}% на «Вызов капитанов» {ultimateMinutes} мин (обычно {ultimatePrice}).',
      cta: 'Все предложения',
    },
    'google-reviews': {
      tag: 'РЕЙТИНГ {rating} ★ В GOOGLE',
      headline: 'Тысячи полётов в Тель-Авиве — {rating} ★ по {reviewCount} отзывам в Google',
      subline: 'От первого взлёта до подготовки линейных пилотов — проверенные впечатления в кабине SimDream',
      cta: 'Читать отзывы в Google',
    },
    'daytime-special-45': {
      tag: 'Дневное предложение · Вс–Вт',
      headline: 'Полёт {daytimeMinutes} мин на Boeing 737 MAX за {daytimePrice}',
      subline: 'По воскресеньям–вторникам 10:00–18:00 с действующим капитаном и до {guestSeats} бесплатных мест для гостей в кабине.',
      cta: 'Забронировать днём',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} балл полёта — баллы не сгорают',
      subline: 'Двойные баллы ({currencyMultiplier}×) при возврате за {currencyDays} дней и программа Wingman: {wingmanFriend} другу и карта {wingmanReferrer} вам.',
      cta: 'В Клуб пилотов',
    },
    'pro-airline-screening': {
      tag: 'Подготовка PRO к отбору',
      headline: 'Raw Data, отказ двигателя на V1 и заходы ILS 1-на-1',
      subline: 'Отработка профилей отбора EL AL · Arkia · Ryanair в профессиональных блоках по {ultimateMinutes} и {grandMinutes} мин.',
      cta: 'Тренировки PRO',
    },
    'gifts-vouchers': {
      tag: 'Подарок из кабины',
      headline: 'Подарите полёт за штурвалом Boeing 737 MAX',
      subline: 'Именные подарочные сертификаты и цифровые карты ({giftMin}–{giftMax}) с мгновенной доставкой и до {guestSeats} бесплатных мест в кабине.',
      cta: 'Выбрать подарок',
    },
  },
  fr: {
    'offers-birthday-salute': {
      tag: 'Jusqu’à {birthdayMax}% offerts',
      headline: 'Anniversaire ({birthdayMin}%–{birthdayMax}%) & Hommage aux héros ({saluteCode})',
      subline: 'Volez durant votre mois d’anniversaire ou appliquez {saluteCode} : {salutePercent}% sur le Défi des Commandants {ultimateMinutes} min ({ultimatePrice}).',
      cta: 'Voir toutes les offres',
    },
    'google-reviews': {
      tag: 'NOTE {rating} ★ SUR GOOGLE',
      headline: 'Des milliers de vols à Tel-Aviv — noté {rating} ★ sur {reviewCount} avis Google',
      subline: 'Premiers vols, familles et pilotes de ligne — des séances 5 étoiles au cockpit SimDream',
      cta: 'Lire les avis Google',
    },
    'daytime-special-45': {
      tag: 'Offre en journée · Dim–Mar',
      headline: 'Vol Boeing 737 MAX de {daytimeMinutes} min à {daytimePrice}',
      subline: 'Du dimanche au mardi, 10:00–18:00, avec un commandant de bord actif et jusqu’à {guestSeats} sièges observateurs offerts.',
      cta: 'Réserver en journée',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} Flight Point, sans expiration',
      subline: 'Points doublés ({currencyMultiplier}×) si vous revolez sous {currencyDays} jours, plus parrainage Wingman : {wingmanFriend} pour votre proche, {wingmanReferrer} pour vous.',
      cta: 'Découvrir le Crew Club',
    },
    'pro-airline-screening': {
      tag: 'Prépa sélection PRO',
      headline: 'Raw Data, panne moteur à V1 et approches ILS 1-à-1',
      subline: 'Préparation ciblée aux sélections EL AL · Arkia · Ryanair en créneaux dédiés de {ultimateMinutes} et {grandMinutes} min.',
      cta: 'Découvrir PRO',
    },
    'gifts-vouchers': {
      tag: 'Cadeaux cockpit',
      headline: 'Offrez un vol aux commandes du Boeing 737 MAX',
      subline: 'Certificats cadeaux nominatifs et cartes cadeaux digitales ({giftMin}–{giftMax}) livrés immédiatement, jusqu’à {guestSeats} invités offerts.',
      cta: 'Offrir un vol',
    },
  },
  ar: {
    'offers-birthday-salute': {
      tag: 'خصم حتى {birthdayMax}%',
      headline: 'عيد الميلاد ({birthdayMin}%–{birthdayMax}%) وتحية لأبطالنا ({saluteCode})',
      subline: 'احتفل في شهر ميلادك أو استخدم {saluteCode} لخصم {salutePercent}% على تحدي القباطنة لمدة {ultimateMinutes} دقيقة (السعر {ultimatePrice}).',
      cta: 'استعرض جميع العروض',
    },
    'google-reviews': {
      tag: 'تقييم {rating} ★ على Google',
      headline: 'آلاف الرحلات في تل أبيب — تقييم {rating} ★ من {reviewCount} مراجعة موثّقة على Google',
      subline: 'تجربة الطيران الأولى، العائلات وطيارو الخطوط الجوية — جلسات قمرة 5 نجوم في SimDream',
      cta: 'قراءة مراجعات Google',
    },
    'daytime-special-45': {
      tag: 'عرض ساعات النهار · الأحد–الثلاثاء',
      headline: 'رحلة Boeing 737 MAX لمدة {daytimeMinutes} دقيقة بسعر {daytimePrice}',
      subline: 'من الأحد إلى الثلاثاء 10:00–18:00 برفقة قبطان طيران نشط ومع حتى {guestSeats} مقاعد مراقب مجانية في القمرة.',
      cta: 'احجز العرض النهاري',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} نقطة طيران — لا تنتهي صلاحيتها',
      subline: 'ضعف النقاط ({currencyMultiplier}×) عند العودة خلال {currencyDays} يوماً، ومكافأة Wingman: {wingmanFriend} لصديقك وبطاقة {wingmanReferrer} لك.',
      cta: 'انضم لنادي الطاقم',
    },
    'pro-airline-screening': {
      tag: 'إعداد مقابلات الطيران PRO',
      headline: 'طيران يدوي Raw Data، عطل محرك عند V1 ومقاربات ILS فردياً',
      subline: 'تحضير عملي لاختبارات EL AL · Arkia · Ryanair في جلسات متخصصة لمدة {ultimateMinutes} و{grandMinutes} دقيقة.',
      cta: 'استكشف تدريبات PRO',
    },
    'gifts-vouchers': {
      tag: 'هدايا قمرة القيادة',
      headline: 'أهدِ تجربة قيادة Boeing 737 MAX حقيقية',
      subline: 'شهادات هدية شخصية وبطاقات هدية رقمية ({giftMin}–{giftMax}) بتسليم فوري ومع حتى {guestSeats} مقاعد مراقب مجانية.',
      cta: 'تصفح الهدايا',
    },
  },
  es: {
    'offers-birthday-salute': {
      tag: 'Hasta {birthdayMax}% dto.',
      headline: 'Cumpleaños ({birthdayMin}%–{birthdayMax}%) y Homenaje a héroes ({saluteCode})',
      subline: 'Vuela en tu mes de cumpleaños o aplica {saluteCode}: {salutePercent}% en Desafío de Comandantes de {ultimateMinutes} min ({ultimatePrice}).',
      cta: 'Ver todas las ofertas',
    },
    'google-reviews': {
      tag: 'VALORACIÓN {rating} ★ EN GOOGLE',
      headline: 'Miles de vuelos en Tel Aviv — {rating} ★ en {reviewCount} reseñas verificadas de Google',
      subline: 'Primeros vuelos, familias y pilotos de aerolínea — sesiones de cabina 5 estrellas en SimDream',
      cta: 'Ver reseñas en Google',
    },
    'daytime-special-45': {
      tag: 'Oferta diurna · Dom–Mar',
      headline: 'Vuelo Boeing 737 MAX de {daytimeMinutes} min por {daytimePrice}',
      subline: 'De domingo a martes, 10:00–18:00, con comandante de aerolínea en activo y hasta {guestSeats} asientos observadores gratis.',
      cta: 'Reservar vuelo diurno',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} Flight Point — nunca caducan',
      subline: 'Suma el doble ({currencyMultiplier}×) al volver en {currencyDays} días y programa Wingman: {wingmanFriend} para tu amigo, tarjeta de {wingmanReferrer} para ti.',
      cta: 'Explorar Crew Club',
    },
    'pro-airline-screening': {
      tag: 'Preparación PRO aerolíneas',
      headline: 'Raw Data, fallo de motor en V1 e ILS 1 a 1',
      subline: 'Práctica enfocada a pruebas de EL AL · Arkia · Ryanair en bloques dedicados de {ultimateMinutes} y {grandMinutes} min.',
      cta: 'Explorar formación PRO',
    },
    'gifts-vouchers': {
      tag: 'Regalos de cabina',
      headline: 'Regala un vuelo al mando del Boeing 737 MAX',
      subline: 'Certificados regalo personalizados y tarjetas digitales ({giftMin}–{giftMax}) con entrega inmediata y hasta {guestSeats} acompañantes gratis.',
      cta: 'Ver opciones de regalo',
    },
  },
  de: {
    'offers-birthday-salute': {
      tag: 'Bis zu {birthdayMax}% Rabatt',
      headline: 'Geburtstag ({birthdayMin}%–{birthdayMax}%) & Dank an Helden ({saluteCode})',
      subline: 'Fliegen Sie im Geburtstagsmonat oder nutzen Sie {saluteCode}: {salutePercent}% auf die {ultimateMinutes}-Min. Captains’ Challenge ({ultimatePrice}).',
      cta: 'Alle Angebote ansehen',
    },
    'google-reviews': {
      tag: '{rating} ★ BEWERTUNG AUF GOOGLE',
      headline: 'Tausende Flüge in Tel Aviv — {rating} ★ aus {reviewCount} verifizierten Google-Bewertungen',
      subline: 'Erstflieger, Familien und Linienpiloten — geprüfte 5-Sterne-Cockpit-Sessions bei SimDream',
      cta: 'Google-Bewertungen lesen',
    },
    'daytime-special-45': {
      tag: 'Tagesangebot · So–Di',
      headline: '{daytimeMinutes} Min. Boeing 737 MAX für {daytimePrice}',
      subline: 'Sonntag bis Dienstag 10:00–18:00 mit aktivem Airline-Kapitän und bis zu {guestSeats} kostenlosen Cockpit-Jumpseats.',
      cta: 'Tagesangebot buchen',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: '₪1 = {pointsPerIls} Flight Point — ohne Verfall',
      subline: 'Doppelte Punkte ({currencyMultiplier}×) bei Rückkehr binnen {currencyDays} Tagen sowie Wingman: {wingmanFriend} für Freunde, {wingmanReferrer} Karte für Sie.',
      cta: 'Zum Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO Airline-Screening-Prep',
      headline: 'Raw Data, V1-Triebwerksausfall & ILS im 1:1-Training',
      subline: 'Gezielte Checkride-Vorbereitung für EL AL · Arkia · Ryanair in fokussierten {ultimateMinutes}- und {grandMinutes}-Minuten-Blöcken.',
      cta: 'PRO-Training entdecken',
    },
    'gifts-vouchers': {
      tag: 'Cockpit-Geschenke',
      headline: 'Verschenken Sie einen Boeing 737 MAX Flug',
      subline: 'Personalisierte Geschenkzertifikate & digitale Geschenkkarten ({giftMin}–{giftMax}) mit Sofortversand und bis zu {guestSeats} Gratis-Jumpseats.',
      cta: 'Geschenke entdecken',
    },
  },
};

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
        href: spec.id === 'google-reviews' ? reviews.directReviewsUrl : spec.href,
        external: Boolean(spec.external),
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
