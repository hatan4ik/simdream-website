/**
 * Lightweight index of on-request World Trio routes used by server-side checkout validation
 * and booking confirmation emails. Keeps the 2,100-line seven-language route catalog
 * (`lib/data/experience-routes.ts`) out of API route chunks in the Wix Worker.
 *
 * Parity with `WORLD_ROUTES` is enforced by `tests/unit/experience-routes.test.ts`.
 */
export const MINIMUM_ROUTE_REQUEST_MINUTES = 60 as const;

export interface OnRequestRouteSummary {
  readonly id: string;
  readonly enTitle: string;
}

import type { Language } from '@/lib/i18n/languages';

export const ON_REQUEST_ROUTE_INDEX: readonly OnRequestRouteSummary[] = [
  { id: 'route-israel-home-skies', enTitle: 'Israel Home Skies' },
  { id: 'route-atlantic-outposts', enTitle: 'Atlantic Outposts' },
  { id: 'route-arctic-lights', enTitle: 'Arctic Northern Lights' },
  { id: 'route-himalaya-roof', enTitle: 'Roof of the World' },
  { id: 'route-african-horizons', enTitle: 'African Great Horizons' },
  { id: 'route-pacific-winds', enTitle: 'Pacific Rim & Trade Winds' },
  { id: 'route-andes-altitude', enTitle: 'Latin American Altitude' },
  { id: 'route-north-american-wilderness', enTitle: 'North American Wilderness' },
];

export const ON_REQUEST_ROUTE_TITLES: Readonly<Record<string, Readonly<Record<Language, string>>>> = {
  'route-israel-home-skies': {
    he: 'שמי הבית: ישראל',
    en: 'Israel Home Skies',
    ru: 'Родное небо: Израиль',
    fr: 'Le ciel de la maison : Israël',
    ar: 'سماء الوطن: إسرائيل',
    es: 'Cielos de Israel',
    de: 'Heimathimmel Israel',
  },
  'route-atlantic-outposts': {
    he: 'מאחזי האטלנטי',
    en: 'Atlantic Outposts',
    ru: 'Форпосты Атлантики',
    fr: 'Avant-postes de l’Atlantique',
    ar: 'مواقع الأطلسي النائية',
    es: 'Puestos Avanzados del Atlántico',
    de: 'Atlantik-Außenposten',
  },
  'route-arctic-lights': {
    he: 'הזוהר הצפוני באזור הארקטי',
    en: 'Arctic Northern Lights',
    ru: 'Северное сияние Арктики',
    fr: 'Aurores boréales de l’Arctique',
    ar: 'الشفق القطبي في القطب الشمالي',
    es: 'Auroras Boreales del Ártico',
    de: 'Arktisches Nordlicht',
  },
  'route-himalaya-roof': {
    he: 'גג העולם',
    en: 'Roof of the World',
    ru: 'Крыша мира',
    fr: 'Le toit du monde',
    ar: 'سقف العالم',
    es: 'El Techo del Mundo',
    de: 'Dach der Welt',
  },
  'route-african-horizons': {
    he: 'האופקים הגדולים של אפריקה',
    en: 'African Great Horizons',
    ru: 'Великие горизонты Африки',
    fr: 'Grands horizons d’Afrique',
    ar: 'آفاق أفريقيا الكبرى',
    es: 'Grandes Horizontes de África',
    de: 'Afrikas große Horizonte',
  },
  'route-pacific-winds': {
    he: 'שולי האוקיינוס השקט ורוחות הסחר',
    en: 'Pacific Rim & Trade Winds',
    ru: 'Тихоокеанский пояс и пассаты',
    fr: 'Bord du Pacifique et alizés',
    ar: 'حافة المحيط الهادئ والرياح التجارية',
    es: 'Cinturón del Pacífico y Vientos Alisios',
    de: 'Pazifik-Ring & Passatwinde',
  },
  'route-andes-altitude': {
    he: 'הגבהים של אמריקה הלטינית',
    en: 'Latin American Altitude',
    ru: 'Высоты Латинской Америки',
    fr: 'Altitudes d’Amérique latine',
    ar: 'ارتفاعات أمريكا اللاتينية',
    es: 'Altitud de América Latina',
    de: 'Lateinamerikanische Höhenflüge',
  },
  'route-north-american-wilderness': {
    he: 'הטבע הפראי של צפון אמריקה',
    en: 'North American Wilderness',
    ru: 'Дикая природа Северной Америки',
    fr: 'Grands espaces d’Amérique du Nord',
    ar: 'براري أمريكا الشمالية',
    es: 'Naturaleza Salvaje de Norteamérica',
    de: 'Nordamerikanische Wildnis',
  },
};

export const ON_REQUEST_ROUTE_STATUS_COPY: Readonly<
  Record<Language, { routeRequestSaved: string; routeRequestConfirmation: string }>
> = {
  he: { routeRequestSaved: 'בקשת המסלול נשמרה עם ההזמנה', routeRequestConfirmation: 'נדרש אישור קברניט' },
  en: { routeRequestSaved: 'Route request saved with booking', routeRequestConfirmation: 'Captain confirmation required' },
  ru: { routeRequestSaved: 'Запрос маршрута сохранён с бронированием', routeRequestConfirmation: 'Требуется подтверждение командира' },
  fr: { routeRequestSaved: 'Demande d’itinéraire enregistrée avec la réservation', routeRequestConfirmation: 'Confirmation du commandant requise' },
  ar: { routeRequestSaved: 'تم حفظ طلب المسار مع الحجز', routeRequestConfirmation: 'يلزم تأكيد القبطان' },
  es: { routeRequestSaved: 'Solicitud de ruta guardada en la reserva', routeRequestConfirmation: 'Requiere confirmación del comandante' },
  de: { routeRequestSaved: 'Routenanfrage mit Buchung gespeichert', routeRequestConfirmation: 'Kapitänsbestätigung erforderlich' },
};

export function findOnRequestRouteSummary(id: string | undefined): OnRequestRouteSummary | undefined {
  if (!id) return undefined;
  return ON_REQUEST_ROUTE_INDEX.find((route) => route.id === id);
}

export function getOnRequestRouteTitle(id: string | undefined, language: Language): string | undefined {
  if (!id) return undefined;
  const titles = ON_REQUEST_ROUTE_TITLES[id];
  return titles ? (titles[language] ?? titles.en) : undefined;
}
