import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import { pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import { fillTemplate } from '@/lib/utils';
import {
  HERO_SPOTLIGHT_REGISTRY_TOKENS,
  HERO_SPOTLIGHT_SPECS,
  type HeroSpotlightAccent,
  type HeroSpotlightSlideId,
} from './home-hero-spotlight-specs';

interface HeroSpotlightSlideTemplate {
  readonly tag: string;
  readonly headline: string;
  readonly subline: string;
  readonly cta: string;
}

interface HeroSpotlightControlsCopy {
  readonly carouselLabel: string;
  readonly previousSlide: string;
  readonly nextSlide: string;
  readonly pauseRotation: string;
  readonly resumeRotation: string;
  /** Interpolates `{index}` (1-based) and `{total}`. */
  readonly goToSlide: string;
}

interface HeroSpotlightLocaleTemplate {
  readonly controls: HeroSpotlightControlsCopy;
  readonly slides: Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>;
}

interface HeroSpotlightSlide {
  readonly id: HeroSpotlightSlideId;
  readonly href: string;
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

const HERO_SPOTLIGHT_TEMPLATES: LocalizedRecord<HeroSpotlightLocaleTemplate> = {
  he: {
    controls: {
      carouselLabel: 'זרקור קוקפיט SimDream — הטבות, מסלולי טיסה ומתנות',
      previousSlide: 'לשקופית הקודמת',
      nextSlide: 'לשקופית הבאה',
      pauseRotation: 'השהיית החלפה אוטומטית',
      resumeRotation: 'המשך החלפה אוטומטית',
      goToSlide: 'מעבר לשקופית {index} מתוך {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'עד {birthdayMax}% הנחה',
        headline: 'יום הולדת ({birthdayMin}%–{birthdayMax}%) ומצדיעים לגיבורים ({saluteCode})',
        subline: 'טסים בחודש יום ההולדת או מנצלים {salutePercent}% הנחה על אתגר קברניטים ל-{ultimateMinutes} דקות (רגיל {ultimatePrice}) למשרתי הביטחון וההצלה.',
        cta: 'לכל ההטבות',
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
  },
  en: {
    controls: {
      carouselLabel: 'SimDream Flight Deck Spotlight — offers, training, and gifts',
      previousSlide: 'Previous spotlight slide',
      nextSlide: 'Next spotlight slide',
      pauseRotation: 'Pause automatic rotation',
      resumeRotation: 'Resume automatic rotation',
      goToSlide: 'Go to slide {index} of {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'Up to {birthdayMax}% Off',
        headline: 'Birthday ({birthdayMin}%–{birthdayMax}%) & Saluting Our Heroes ({saluteCode})',
        subline: 'Celebrate in your birthday month or apply {saluteCode} for {salutePercent}% off the {ultimateMinutes}-min Captains’ Challenge (regular {ultimatePrice}).',
        cta: 'Explore all offers',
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
  },
  ru: {
    controls: {
      carouselLabel: 'Витрина кабины SimDream — акции, тренажёр PRO и подарки',
      previousSlide: 'Предыдущий слайд',
      nextSlide: 'Следующий слайд',
      pauseRotation: 'Приостановить автопрокрутку',
      resumeRotation: 'Возобновить автопрокрутку',
      goToSlide: 'Перейти к слайду {index} из {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'Скидка до {birthdayMax}%',
        headline: 'День рождения ({birthdayMin}%–{birthdayMax}%) и «Чествуем героев» ({saluteCode})',
        subline: 'Летайте в месяц дня рождения или примените {saluteCode}: {salutePercent}% на «Вызов капитанов» {ultimateMinutes} мин (обычно {ultimatePrice}).',
        cta: 'Все предложения',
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
  },
  fr: {
    controls: {
      carouselLabel: 'À la une du cockpit SimDream — offres, PRO et cadeaux',
      previousSlide: 'Diapositive précédente',
      nextSlide: 'Diapositive suivante',
      pauseRotation: 'Mettre en pause le défilement',
      resumeRotation: 'Reprendre le défilement',
      goToSlide: 'Aller à la diapositive {index} sur {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'Jusqu’à {birthdayMax}% offerts',
        headline: 'Anniversaire ({birthdayMin}%–{birthdayMax}%) & Hommage aux héros ({saluteCode})',
        subline: 'Volez durant votre mois d’anniversaire ou appliquez {saluteCode} : {salutePercent}% sur le Défi des Commandants {ultimateMinutes} min ({ultimatePrice}).',
        cta: 'Voir toutes les offres',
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
  },
  ar: {
    controls: {
      carouselLabel: 'أبرز عروض قمرة قيادة SimDream — العروض، التدريب المهني والهدايا',
      previousSlide: 'الشريحة السابقة',
      nextSlide: 'الشريحة التالية',
      pauseRotation: 'إيقاف التبديل التلقائي',
      resumeRotation: 'استئناف التبديل التلقائي',
      goToSlide: 'الانتقال إلى الشريحة {index} من {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'خصم حتى {birthdayMax}%',
        headline: 'عيد الميلاد ({birthdayMin}%–{birthdayMax}%) وتحية لأبطالنا ({saluteCode})',
        subline: 'احتفل في شهر ميلادك أو استخدم {saluteCode} لخصم {salutePercent}% على تحدي القباطنة لمدة {ultimateMinutes} دقيقة (السعر {ultimatePrice}).',
        cta: 'استعرض جميع العروض',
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
  },
  es: {
    controls: {
      carouselLabel: 'Destacados de cabina SimDream — ofertas, PRO y regalos',
      previousSlide: 'Diapositiva anterior',
      nextSlide: 'Diapositiva siguiente',
      pauseRotation: 'Pausar rotación automática',
      resumeRotation: 'Reanudar rotación automática',
      goToSlide: 'Ir a la diapositiva {index} de {total}',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'Hasta {birthdayMax}% dto.',
        headline: 'Cumpleaños ({birthdayMin}%–{birthdayMax}%) y Homenaje a héroes ({saluteCode})',
        subline: 'Vuela en tu mes de cumpleaños o aplica {saluteCode}: {salutePercent}% en Desafío de Comandantes de {ultimateMinutes} min ({ultimatePrice}).',
        cta: 'Ver todas las ofertas',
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
  },
  de: {
    controls: {
      carouselLabel: 'SimDream Cockpit-Highlights — Angebote, PRO-Training und Geschenke',
      previousSlide: 'Vorherige Folie',
      nextSlide: 'Nächste Folie',
      pauseRotation: 'Automatischen Wechsel pausieren',
      resumeRotation: 'Automatischen Wechsel fortsetzen',
      goToSlide: 'Zu Folie {index} von {total} wechseln',
    },
    slides: {
      'offers-birthday-salute': {
        tag: 'Bis zu {birthdayMax}% Rabatt',
        headline: 'Geburtstag ({birthdayMin}%–{birthdayMax}%) & Dank an Helden ({saluteCode})',
        subline: 'Fliegen Sie im Geburtstagsmonat oder nutzen Sie {saluteCode}: {salutePercent}% auf die {ultimateMinutes}-Min. Captains’ Challenge ({ultimatePrice}).',
        cta: 'Alle Angebote ansehen',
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
  },
};

export function getHeroSpotlightCopy(language: SupportedLanguage): HeroSpotlightCopy {
  const locale = HERO_SPOTLIGHT_TEMPLATES[language] ?? HERO_SPOTLIGHT_TEMPLATES.en;
  return {
    controls: locale.controls,
    slides: HERO_SPOTLIGHT_SPECS.map((spec) => {
      const tpl = locale.slides[spec.id];
      return {
        id: spec.id,
        href: spec.href,
        accent: spec.accent,
        imageSrc: spec.imageSrc,
        width: spec.width,
        height: spec.height,
        alt: pickLocalizedMediaText(spec.alt, language),
        tag: fillTemplate(tpl.tag, HERO_SPOTLIGHT_REGISTRY_TOKENS),
        headline: fillTemplate(tpl.headline, HERO_SPOTLIGHT_REGISTRY_TOKENS),
        subline: fillTemplate(tpl.subline, HERO_SPOTLIGHT_REGISTRY_TOKENS),
        cta: fillTemplate(tpl.cta, HERO_SPOTLIGHT_REGISTRY_TOKENS),
      };
    }),
  };
}
