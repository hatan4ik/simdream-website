import type { Language } from '@/lib/i18n/languages';
import { fillTemplate } from '@/lib/utils';

/**
 * Compact 7-locale labels for the 80-Day World Tour navigation shortcut,
 * `/experiences` single-row discovery tiles, short card durations, and the
 * World Trios progressive-disclosure toggle. Kept tiny so shared chrome
 * (`Navbar`, `/experiences`, `/subscriptions`, `HomeFeaturedPackages`) never
 * imports the full 7-locale prose dictionaries.
 */
const WORLD_TOUR_NAV_LABEL: Readonly<Record<Language, string>> = {
  en: '80-Day World Tour',
  he: 'מסביב לעולם ב-80 יום',
  ru: 'Вокруг света за 80 дней',
  fr: 'Tour du monde en 80 jours',
  ar: 'حول العالم في 80 يوماً',
  es: 'Vuelta al Mundo en 80 Días',
  de: 'In 80 Tagen um die Welt',
};

interface ExperiencesCategoryMeta {
  readonly all: string;
  readonly recreational: string;
  readonly 'world-tour': string;
  readonly subscriptionsTemplate: string;
  readonly fear_of_flying: string;
}

const EXPERIENCES_CATEGORY_META: Readonly<Record<Language, ExperiencesCategoryMeta>> = {
  en: {
    all: 'Every flight & track',
    recreational: '30–120 min · 39 routes',
    'world-tour': 'North, South & Charity',
    subscriptionsTemplate: 'Save up to {pct}%',
    fear_of_flying: 'Calm 1-on-1 · 60 min',
  },
  he: {
    all: 'הכול במקום אחד',
    recreational: '30–120 דק׳ · 39 מסלולים',
    'world-tour': 'צפון, דרום והתרמה',
    subscriptionsTemplate: 'חיסכון עד {pct}%',
    fear_of_flying: '1 על 1 בקצב רגוע',
  },
  ru: {
    all: 'Все полёты и курсы',
    recreational: '30–120 мин · 39 маршрутов',
    'world-tour': 'Север, юг и эстафета',
    subscriptionsTemplate: 'Выгода до {pct}%',
    fear_of_flying: 'Спокойно · 1 на 1',
  },
  fr: {
    all: 'Tous les vols et parcours',
    recreational: '30–120 min · 39 routes',
    'world-tour': 'Nord, Sud & caritatif',
    subscriptionsTemplate: 'Jusqu’à −{pct} %',
    fear_of_flying: '1-à-1 au calme',
  },
  ar: {
    all: 'جميع الرحلات والمسارات',
    recreational: '30–120 دقيقة · 39 مساراً',
    'world-tour': 'شمال وجنوب وخيري',
    subscriptionsTemplate: 'وفّروا حتى {pct}%',
    fear_of_flying: 'جلسة فردية هادئة',
  },
  es: {
    all: 'Todos los vuelos',
    recreational: '30–120 min · 39 rutas',
    'world-tour': 'Norte, sur y solidario',
    subscriptionsTemplate: 'Ahorra hasta {pct}%',
    fear_of_flying: '1 a 1 sin prisa',
  },
  de: {
    all: 'Alle Flüge & Pakete',
    recreational: '30–120 Min. · 39 Routen',
    'world-tour': 'Nord, Süd & Spende',
    subscriptionsTemplate: 'Bis zu {pct} % sparen',
    fear_of_flying: 'Ruhiges 1:1 · 60 Min.',
  },
};

const SHORT_MINUTES_LABEL: Readonly<Record<Language, string>> = {
  en: 'min',
  he: 'דק׳',
  ru: 'мин',
  fr: 'min',
  ar: 'دقيقة',
  es: 'min',
  de: 'Min.',
};

interface WorldRoutesPreviewLabels {
  readonly showAll: (count: number) => string;
  readonly showFeatured: string;
  readonly showingSummary: (shown: number, total: number) => string;
}

const WORLD_ROUTES_PREVIEW_TEMPLATES: Readonly<
  Record<Language, { showAll: string; showFeatured: string; showingSummary: string }>
> = {
  en: {
    showAll: 'View all {count} World Trios',
    showFeatured: 'Show featured routes only',
    showingSummary: 'Showing {shown} featured of {total} routes',
  },
  he: {
    showAll: 'הצגת כל {count} מסלולי העולם',
    showFeatured: 'הצגת מסלולים נבחרים בלבד',
    showingSummary: 'מוצגים {shown} מסלולים נבחרים מתוך {total}',
  },
  ru: {
    showAll: 'Показать все {count} маршрутов мира',
    showFeatured: 'Показать только избранные',
    showingSummary: 'Показано {shown} избранных из {total} маршрутов',
  },
  fr: {
    showAll: 'Voir les {count} World Trios',
    showFeatured: 'Afficher la sélection uniquement',
    showingSummary: '{shown} itinéraires sélectionnés sur {total}',
  },
  ar: {
    showAll: 'عرض جميع المسارات العالمية ({count})',
    showFeatured: 'عرض المسارات المختارة فقط',
    showingSummary: 'عرض {shown} مسارات مختارة من أصل {total}',
  },
  es: {
    showAll: 'Ver las {count} rutas mundiales',
    showFeatured: 'Mostrar solo destacadas',
    showingSummary: 'Mostrando {shown} destacadas de {total} rutas',
  },
  de: {
    showAll: 'Alle {count} World Trios anzeigen',
    showFeatured: 'Nur Auswahl anzeigen',
    showingSummary: '{shown} empfohlene von {total} Routen',
  },
};

export function getWorldTourNavLabel(language: Language): string {
  return WORLD_TOUR_NAV_LABEL[language] ?? WORLD_TOUR_NAV_LABEL.en;
}

export function getExperiencesCategorySubtitle(
  language: Language,
  categoryId: string,
  maxTrackSavingPercent?: number
): string | undefined {
  const meta = EXPERIENCES_CATEGORY_META[language] ?? EXPERIENCES_CATEGORY_META.en;
  if (categoryId === 'subscriptions') {
    return maxTrackSavingPercent && maxTrackSavingPercent > 0
      ? fillTemplate(meta.subscriptionsTemplate, { pct: maxTrackSavingPercent })
      : undefined;
  }
  return categoryId === 'all' ||
    categoryId === 'recreational' ||
    categoryId === 'world-tour' ||
    categoryId === 'fear_of_flying'
    ? meta[categoryId]
    : undefined;
}

export function getShortMinutesLabel(language: Language): string {
  return SHORT_MINUTES_LABEL[language] ?? SHORT_MINUTES_LABEL.en;
}

export function getWorldRoutesPreviewLabels(language: Language): WorldRoutesPreviewLabels {
  const tpl = WORLD_ROUTES_PREVIEW_TEMPLATES[language] ?? WORLD_ROUTES_PREVIEW_TEMPLATES.en;
  return {
    showAll: (count) => fillTemplate(tpl.showAll, { count }),
    showFeatured: tpl.showFeatured,
    showingSummary: (shown, total) => fillTemplate(tpl.showingSummary, { shown, total }),
  };
}
