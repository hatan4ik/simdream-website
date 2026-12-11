/**
 * Lightweight index of on-request World Trio routes used by server-side checkout validation
 * and booking confirmation emails. Keeps the 2,100-line seven-language route catalog
 * (`lib/data/experience-routes.ts`) out of API route chunks in the Wix Worker.
 *
 * Parity with `WORLD_ROUTES` is enforced by `tests/unit/experience-routes.test.ts`.
 */
export const MINIMUM_ROUTE_REQUEST_MINUTES = 60 as const;

interface OnRequestRouteSummary {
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
  { id: 'route-lost-runways', enTitle: 'Runways Lost to Time' },
  { id: 'route-italian-volcanoes', enTitle: 'Italian Volcanoes & Strait of Messina' },
  { id: 'route-patagonia-end', enTitle: 'End of the Earth: Patagonia' },
  { id: 'route-atlantic-stepping-stones', enTitle: 'The Atlantic Stepping Stones' },
  { id: 'route-ring-of-fire-sea', enTitle: 'Ring of Fire & Ocean-Built Runways' },
  { id: 'route-east-asia-insiders', enTitle: 'East Asia’s Insider Approaches' },
  { id: 'route-red-sea-rift', enTitle: 'Red Sea Rift & Spice Route Skies' },
  { id: 'route-aegean-meltemi', enTitle: 'Aegean Meltemi: Tel Aviv’s Classic Holiday Run' },
];

const ON_REQUEST_ROUTE_TITLES: Readonly<Record<string, Readonly<Record<Language, string>>>> = {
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
  'route-lost-runways': {
    he: 'מסלולים שנעלמו מהמפה',
    en: 'Runways Lost to Time',
    ru: 'Полосы, ушедшие в историю',
    fr: 'Les pistes disparues des cartes',
    ar: 'مدارج طواها الزمن',
    es: 'Pistas Perdidas en el Tiempo',
    de: 'Vergessene Pisten der Geschichte',
  },
  'route-italian-volcanoes': {
    he: 'הרי הגעש של איטליה ומצר מסינה',
    en: 'Italian Volcanoes & Strait of Messina',
    ru: 'Вулканы Италии и Мессинский пролив',
    fr: 'Volcans d’Italie et détroit de Messine',
    ar: 'براكين إيطاليا ومضيق ميسينا',
    es: 'Volcanes de Italia y Estrecho de Mesina',
    de: 'Italiens Vulkane & Straße von Messina',
  },
  'route-patagonia-end': {
    he: 'סוף העולם: פטגוניה וארץ האש',
    en: 'End of the Earth: Patagonia',
    ru: 'Край света: Патагония и Огненная Земля',
    fr: 'Bout du monde : Patagonie et Terre de Feu',
    ar: 'نهاية الأرض: باتاغونيا وأرض النار',
    es: 'El Fin del Mundo: Patagonia y Tierra del Fuego',
    de: 'Am Ende der Welt: Patagonien',
  },
  'route-atlantic-stepping-stones': {
    he: 'אבני הדרך של האטלנטי',
    en: 'The Atlantic Stepping Stones',
    ru: 'Опорные точки Атлантики',
    fr: 'Les escales mythiques de l’Atlantique',
    ar: 'محطات عبور الأطلسي التاريخية',
    es: 'Las Escalas Históricas del Atlántico',
    de: 'Die Atlantik-Sprungbretter',
  },
  'route-ring-of-fire-sea': {
    he: 'טבעת האש ומסלולים בלב הים',
    en: 'Ring of Fire & Ocean-Built Runways',
    ru: 'Огненное кольцо и полосы в океане',
    fr: 'Ceinture de feu et pistes sur la mer',
    ar: 'حزام النار ومدارج وسط البحر',
    es: 'Anillo de Fuego y Pistas en el Mar',
    de: 'Pazifischer Feuerring & Pisten im Meer',
  },
  'route-east-asia-insiders': {
    he: 'גישות המקצוענים של מזרח אסיה',
    en: 'East Asia’s Insider Approaches',
    ru: 'Секретные заходы Восточной Азии',
    fr: 'Les approches secrètes d’Asie de l’Est',
    ar: 'مقاربات الخبراء في شرق آسيا',
    es: 'Aproximaciones Secretas de Asia Oriental',
    de: 'Ostasiens Insider-Anflüge',
  },
  'route-red-sea-rift': {
    he: 'השבר הסורי-אפריקאי ושמי הים האדום',
    en: 'Red Sea Rift & Spice Route Skies',
    ru: 'Рифт Красного моря и пути пряностей',
    fr: 'Rift de la mer Rouge et route des épices',
    ar: 'أخدود البحر الأحمر وطريق التوابل',
    es: 'Valle del Rift y Ruta del Mar Rojo',
    de: 'Rotes Meer & Himmel der Gewürzroute',
  },
  'route-aegean-meltemi': {
    he: 'רוחות המלטמי בים האגאי: קלאסיקת הקיץ מנתב״ג',
    en: 'Aegean Meltemi: Tel Aviv’s Classic Holiday Run',
    ru: 'Эгейский мельтеми: летняя классика из Тель-Авива',
    fr: 'Meltem égéen : les classiques d’été depuis Tel-Aviv',
    ar: 'رياح بحر إيجة: رحلات الصيف الكلاسيكية',
    es: 'Meltemi del Egeo: Los Clásicos de Verano desde Tel Aviv',
    de: 'Ägäis-Meltemi: Sommerklassiker ab Tel Aviv',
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

export function getOnRequestRouteTitle(id: string | undefined, language: Language): string | undefined {
  if (!id) return undefined;
  const titles = ON_REQUEST_ROUTE_TITLES[id];
  return titles ? (titles[language] ?? titles.en) : undefined;
}
