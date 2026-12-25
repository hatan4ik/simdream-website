import type { Language } from '@/lib/i18n/languages';

/**
 * Compact 7-locale labels for the 80-Day World Tour navigation shortcut and
 * in-page quick-jump pills. Kept tiny so shared chrome (`Navbar`, `/experiences`,
 * `/subscriptions`, `HomeFeaturedPackages`) never imports the full 7-locale
 * World Tour prose dictionary.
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

interface WorldTourQuickJumpLabels {
  readonly worldRoutes: string;
  readonly worldTour: string;
  readonly charityRelay: string;
}

const WORLD_TOUR_QUICK_JUMP: Readonly<Record<Language, WorldTourQuickJumpLabels>> = {
  en: { worldRoutes: '39 World Trios', worldTour: '80-Day World Tour', charityRelay: 'Charity Relay' },
  he: { worldRoutes: '39 מסלולי עולם', worldTour: 'מסביב לעולם ב-80 יום', charityRelay: 'מרוץ התרמה' },
  ru: { worldRoutes: '39 маршрутов мира', worldTour: 'Вокруг света за 80 дней', charityRelay: 'Благотворительность' },
  fr: { worldRoutes: '39 World Trios', worldTour: 'Tour du monde en 80 jours', charityRelay: 'Relais caritatif' },
  ar: { worldRoutes: '39 مساراً عالمياً', worldTour: 'حول العالم في 80 يوماً', charityRelay: 'تتابع خيري' },
  es: { worldRoutes: '39 rutas mundiales', worldTour: 'Vuelta al Mundo en 80 Días', charityRelay: 'Relevo solidario' },
  de: { worldRoutes: '39 World Trios', worldTour: 'In 80 Tagen um die Welt', charityRelay: 'Spendenstaffel' },
};

export function getWorldTourNavLabel(language: Language): string {
  return WORLD_TOUR_NAV_LABEL[language] ?? WORLD_TOUR_NAV_LABEL.en;
}

export function getWorldTourQuickJumpLabels(language: Language): WorldTourQuickJumpLabels {
  return WORLD_TOUR_QUICK_JUMP[language] ?? WORLD_TOUR_QUICK_JUMP.en;
}
