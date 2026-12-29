import {
  LANGUAGES,
  type Language,
  type LocalizedRecord,
} from '@/lib/i18n/languages';
import {
  ABOUT_SHOWCASE_MEDIA,
  FEAR_OF_FLYING_MEDIA,
  HOME_HERO_MEDIA,
  pickLocalizedMediaText,
} from '@/lib/media/cockpit-media';
import { HERO_SPOTLIGHT_PRIMARY_TEMPLATES } from './home-hero-spotlight-copy-primary';
import { HERO_SPOTLIGHT_SECONDARY_TEMPLATES } from './home-hero-spotlight-copy-secondary';
import {
  type HeroSpotlightControlsCopy,
  type HeroSpotlightNamespaceCopy,
  type HeroSpotlightSlideId,
  type HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

const HERO_SPOTLIGHT_CONTROLS: LocalizedRecord<HeroSpotlightControlsCopy> = {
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
    carouselLabel: 'Главное в SimDream — акции, отзывы, маршруты «Три аэропорта», статьи и подарки',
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

const CREW_CLUB_SPOTLIGHT_ALT: LocalizedRecord<string> = {
  he: 'חבר מועדון SimDream במושב הקברניט לצד טייס ומדריך מנוסה במדים בתוך קוקפיט הבואינג 737 MAX בתל אביב',
  en: 'SimDream guest in the Captain’s seat beside a uniformed licensed pilot instructor inside the Tel Aviv Boeing 737 MAX cockpit',
  ru: 'Гость SimDream в кресле командира рядом с лицензированным пилотом-инструктором авиалайнера в кабине Boeing 737 MAX в Тель-Авиве',
  fr: 'Participant SimDream au siège commandant aux côtés d’un pilote breveté en uniforme dans le cockpit Boeing 737 MAX à Tel-Aviv',
  ar: 'ضيف SimDream في مقعد القبطان بجانب طيار مدرب بالزي الرسمي داخل قمرة بوينغ 737 MAX في تل أبيب',
  es: 'Visitante de SimDream en el asiento del capitán junto a un piloto instructor uniformado en la cabina Boeing 737 MAX en Tel Aviv',
  de: 'SimDream-Gast auf dem Kapitänssitz neben einem uniformierten Piloten-Instruktor im Boeing 737 MAX Cockpit in Tel Aviv',
};

const CAPTAIN_MEDIA = ABOUT_SHOWCASE_MEDIA[1];

const HERO_SPOTLIGHT_ALT_RECORDS: Readonly<Record<HeroSpotlightSlideId, LocalizedRecord<string>>> = {
  'offers-birthday-salute': HOME_HERO_MEDIA.alt,
  'google-reviews': CAPTAIN_MEDIA.alt,
  'world-trios': HOME_HERO_MEDIA.alt,
  'world-tour-80': HOME_HERO_MEDIA.alt,
  'daytime-special-45': FINAL_APPROACH_STILL_ALT,
  'crew-club-loyalty': CREW_CLUB_SPOTLIGHT_ALT,
  'pro-airline-screening': HOME_HERO_MEDIA.alt,
  'cockpit-blog-story': FINAL_APPROACH_STILL_ALT,
  'gifts-vouchers': FEAR_OF_FLYING_MEDIA.alt,
};

const HERO_SPOTLIGHT_SLIDE_TEMPLATES: LocalizedRecord<
  Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>
> = {
  ...HERO_SPOTLIGHT_PRIMARY_TEMPLATES,
  ...HERO_SPOTLIGHT_SECONDARY_TEMPLATES,
};

function buildLocaleHeroSpotlightNamespaceCopy(language: Language): HeroSpotlightNamespaceCopy {
  const controls = HERO_SPOTLIGHT_CONTROLS[language] ?? HERO_SPOTLIGHT_CONTROLS.en;
  const slides = HERO_SPOTLIGHT_SLIDE_TEMPLATES[language] ?? HERO_SPOTLIGHT_SLIDE_TEMPLATES.en;
  const alts = Object.fromEntries(
    (Object.keys(HERO_SPOTLIGHT_ALT_RECORDS) as HeroSpotlightSlideId[]).map((slideId) => [
      slideId,
      pickLocalizedMediaText(HERO_SPOTLIGHT_ALT_RECORDS[slideId], language),
    ])
  ) as Record<HeroSpotlightSlideId, string>;

  return { controls, slides, alts };
}

/**
 * Full 7-locale `hero-spotlight` namespace dictionary consumed by
 * `lib/i18n/namespace-registry.ts` and emitted to
 * `public/data/i18n/ns/hero-spotlight/<lang>.json` by `scripts/generate-i18n-bundles.ts`.
 * Client components must NEVER import this module directly.
 */
export const HERO_SPOTLIGHT_NAMESPACE_COPY: Readonly<
  Record<Language, HeroSpotlightNamespaceCopy>
> = Object.fromEntries(
  LANGUAGES.map(({ code }) => [code, buildLocaleHeroSpotlightNamespaceCopy(code)])
) as Record<Language, HeroSpotlightNamespaceCopy>;
