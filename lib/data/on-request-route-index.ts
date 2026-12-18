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
  { id: 'route-new-seven-wonders', enTitle: 'New Seven Wonders — Mountain, Wall & Eternal City' },
  { id: 'route-ancient-wonders', enTitle: 'Ancient & Modern Wonders — Petra, Taj Mahal & Chichén Itzá' },
  { id: 'route-glacier-fjords', enTitle: 'Glacier Fjords & Real-World 737 Bush Classics' },
  { id: 'route-midnight-skylines', enTitle: 'Midnight Skylines & Neon Runways — Volume II' },
  { id: 'route-us-tight-strips', enTitle: 'American Downtown Skylines & Tight Urban Strips' },
  { id: 'route-books-flight-deck', enTitle: 'Books From the Flight Deck — The Little Prince, Harry Potter & Casablanca' },
  { id: 'route-cinema-spies', enTitle: 'Silver-Screen & Spy Runways — 007, Dracula & The Orient Express' },
  { id: 'route-grand-prix-skies', enTitle: 'Grand Prix Skies — Formula 1 Capitals From Above' },
  { id: 'route-ifr-pop-culture', enTitle: 'Pop-Culture IFR Charts — Disney Magic, Country Music & Irish Guinness' },
  { id: 'route-ifr-torture-test', enTitle: 'Captain’s IFR Torture Test — Offset LDA, 4.46° Steep ILS & High-Gradient Missed' },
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
  'route-new-seven-wonders': {
    he: 'שבעת פלאי תבל — הרים, חומה ועיר נצח',
    en: 'New Seven Wonders — Mountain, Wall & Eternal City',
    ru: 'Семь чудес света — Горы, Стена и Вечный город',
    fr: 'Sept Merveilles — Montagne, Muraille et Ville éternelle',
    ar: 'عجائب الدنيا السبع — الجبل والسور والمدينة الخالدة',
    es: 'Siete Maravillas — Montaña, Muralla y Ciudad Eterna',
    de: 'Neue Sieben Weltwunder — Anden, Mauer & Ewige Stadt',
  },
  'route-ancient-wonders': {
    he: 'פלאי העולם העתיק והחדש — פטרה, טאג׳ מאהל וצ׳יצ׳ן איצה',
    en: 'Ancient & Modern Wonders — Petra, Taj Mahal & Chichén Itzá',
    ru: 'Чудеса древности и современности — Петра, Тадж-Махал и Чичен-Ица',
    fr: 'Merveilles anciennes et modernes — Pétra, Taj Mahal & Chichén Itzá',
    ar: 'عجائب قديمة وحديثة — البتراء وتاج محل وتشيتشن إيتزا',
    es: 'Maravillas Antiguas y Modernas — Petra, Taj Mahal y Chichén Itzá',
    de: 'Weltwunder damals & heute — Petra, Taj Mahal & Chichén Itzá',
  },
  'route-glacier-fjords': {
    he: 'פיורדי הקרחונים — גישות קצה אמיתיות ב-737',
    en: 'Glacier Fjords & Real-World 737 Bush Classics',
    ru: 'Ледниковые фьорды — суровая классика 737',
    fr: 'Fjords glaciaires et vrais classiques 737 du Grand Nord',
    ar: 'المضائق الجليدية وكلاسيكيات بوينغ 737 القطبية',
    es: 'Fiordos Glaciares — Clásicos Reales del 737',
    de: 'Gletscherfjorde & echte 737-Polarklassiker',
  },
  'route-midnight-skylines': {
    he: 'קווי רקיע בחצות ומסלולי ניאון — חלק ב׳',
    en: 'Midnight Skylines & Neon Runways — Volume II',
    ru: 'Полуночные мегаполисы и неоновые полосы — Часть II',
    fr: 'Skylines de minuit et pistes néon — Volume II',
    ar: 'أفق منتصف الليل ومدارج النيون — الجزء الثاني',
    es: 'Horizontes de Medianoche y Pistas de Neón — Vol. II',
    de: 'Mitternachts-Skylines & Neon-Pisten — Teil II',
  },
  'route-us-tight-strips': {
    he: 'מרכזי הערים והמסלולים הצפופים של אמריקה',
    en: 'American Downtown Skylines & Tight Urban Strips',
    ru: 'Тесные городские полосы и небоскрёбы США',
    fr: 'Skylines américaines et pistes urbaines serrées',
    ar: 'أفق المدن الأمريكية والمدارج الحضرية الضيقة',
    es: 'Skylines de EE. UU. y Pistas Urbanas Ajustadas',
    de: 'US-Innenstadt-Skylines & Enge Stadtpisten',
  },
  'route-books-flight-deck': {
    he: 'ספרים מתא הטייס — הנסיך הקטן, הארי פוטר וקזבלנקה',
    en: 'Books From the Flight Deck — The Little Prince, Harry Potter & Casablanca',
    ru: 'Книги из кабины — Маленький принц, Гарри Поттер и Касабланка',
    fr: 'Livres vus du cockpit — Le Petit Prince, Harry Potter & Casablanca',
    ar: 'كتب من قمرة القيادة — الأمير الصغير وهاري بوتر وكازابلانكا',
    es: 'Libros Desde la Cabina — El Principito, Harry Potter y Casablanca',
    de: 'Bücher aus dem Cockpit — Der Kleine Prinz, Harry Potter & Casablanca',
  },
  'route-cinema-spies': {
    he: 'מסלולי קולנוע וריגול — 007, דרקולה והאוריינט אקספרס',
    en: 'Silver-Screen & Spy Runways — 007, Dracula & The Orient Express',
    ru: 'Кино и шпионские полосы — 007, Дракула и Восточный экспресс',
    fr: 'Pistes de cinéma et d’espionnage — 007, Dracula & L’Orient-Express',
    ar: 'مدارج السينما والجاسوسية — 007 ودراكولا وقطار الشرق السريع',
    es: 'Pistas de Cine y Espías — 007, Drácula y El Orient Express',
    de: 'Kino- & Spionage-Pisten — 007, Dracula & Orient-Express',
  },
  'route-grand-prix-skies': {
    he: 'שמי הגרנד פרי — בירות הפורמולה 1 מלמעלה',
    en: 'Grand Prix Skies — Formula 1 Capitals From Above',
    ru: 'Небо Гран-при — столицы Формулы-1 с высоты',
    fr: 'Ciels de Grand Prix — Capitales de Formule 1 vues du cockpit',
    ar: 'سماء الجائزة الكبرى — عواصم فورمولا 1 من القمرة',
    es: 'Cielos de Gran Premio — Capitales de Fórmula 1 Desde Arriba',
    de: 'Grand-Prix-Himmel — Formel-1-Metropolen aus dem Cockpit',
  },
  'route-ifr-pop-culture': {
    he: 'מפות IFR מהתרבות הפופולרית — דיסני, קאנטרי וגינס אירי',
    en: 'Pop-Culture IFR Charts — Disney Magic, Country Music & Irish Guinness',
    ru: 'Поп-культура на картах IFR — Дисней, кантри и ирландский Гиннесс',
    fr: 'Cartes IFR pop-culture — Disney, Country & Guinness d’Irlande',
    ar: 'خرائط IFR من الثقافة الشعبية — ديزني والكانتري وغينيس الأيرلندية',
    es: 'Cartas IFR de Cultura Pop — Disney, Country y Guinness Irlandesa',
    de: 'Popkultur-IFR-Karten — Disney, Country & Irisches Guinness',
  },
  'route-ifr-torture-test': {
    he: 'מבחן המכשירים של הקברניט — LDA מוסט, ILS 4.46° וטיפוס חד',
    en: 'Captain’s IFR Torture Test — Offset LDA, 4.46° Steep ILS & High-Gradient Missed',
    ru: 'Экзамен командира по IFR — смещённый LDA, крутая ILS 4,46° и уход в горы',
    fr: 'Épreuve IFR du commandant — LDA décalé, ILS à 4,46° et remise de gaz raide',
    ar: 'اختبار القبطان للطيران الآلي — LDA منحرف وILS حاد 4.46° وتصعيد شديد',
    es: 'Prueba Extrema IFR del Comandante — LDA Desplazado, ILS de 4,46° y Frustrada Empinada',
    de: 'IFR-Härtetest des Kapitäns — Versetzter LDA, 4,46°-Steil-ILS & Steiler Durchstart',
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
