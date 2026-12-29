import type { LocalizedRecord } from '@/lib/i18n/translations';
import type { QuickComboPreset } from './StorefrontAddonsSection';

export interface StorefrontExpressCopy {
  heroBadgePrimary: string;
  heroBadgeSecondary: string;
  heroSpecsPill: string;
  buyBoxTitle: string;
  vatAndInstructor: string;
  totalFlightLabel: string;
  minutesLong: (minutes: number) => string;
  minutesCompact: (minutes: number) => string;
  durationBreakdown: (baseMinutes: number, addonsMinutes: number) => string;
  statusLabel: string;
  statusReady: string;
  statusSelectSlot: string;
  dateLabel: string;
  runwayWindowLabel: string;
  slotTimeUsed: (minutes: number) => string;
  maxWindow: (minutes: number) => string;
  selectedManifest: (count: number) => string;
  addonFlightTime: (minutes: number) => string;
  sessionUpgrade: string;
  removeAddonAria: (addonName: string) => string;
  expressManifestLegend: string;
  comboBadgeDuration: (badge: string, minutes: number) => string;
  percentOff: (percent: number) => string;
  comboTotal: (minutes: number) => string;
  noOpenDurationSlotsToday: (minutes: number) => string;
  needsDurationMaxSlot: (neededMinutes: number, maxMinutes: number) => string;
  comboActiveReset: string;
  applyCombo: (formattedPrice: string) => string;
  plusMinutesLong: (minutes: number) => string;
  worldTrioRoute: string;
  cockpitModule: string;
  guestExtra: string;
  exceedsSlotWindow: (maxMinutes: number, startTime?: string) => string;
  extendsFlightBy: (minutes: number) => string;
  includedDuringSession: string;
  addedToFlight: string;
  addToFlight: string;
  quickCombos: readonly QuickComboPreset[];
}

const EU_ADDONS = ['addon-cold-dark', 'addon-classical-eu'];
const EXTREME_ADDONS = ['addon-xwind-ifr', 'addon-extreme-airports'];
const MED_ADDONS = ['addon-med-islands', 'addon-extra-seat'];

export const STOREFRONT_EXPRESS_COPY: LocalizedRecord<StorefrontExpressCopy> = {
  en: {
    heroBadgePrimary: 'Boeing 737 MAX Flight Deck',
    heroBadgeSecondary: '• Instant confirmation',
    heroSpecsPill: '● 1:1 Scale Boeing 737 MAX 8 • Tel Aviv (36 Gershon Shatz St) • Age 10+',
    buyBoxTitle: 'Flight booking summary',
    vatAndInstructor: 'Includes VAT • Licensed Pilot Instructor Included',
    totalFlightLabel: 'Total flight',
    minutesLong: (m) => `${m} min`,
    minutesCompact: (m) => `${m}m`,
    durationBreakdown: (base, addons) => `${base}m + ${addons}m`,
    statusLabel: 'Status:',
    statusReady: 'Available — Cockpit Ready',
    statusSelectSlot: 'Select a Departure Time',
    dateLabel: 'Date:',
    runwayWindowLabel: 'Departure time:',
    slotTimeUsed: (m) => `Flight time: ${m} min`,
    maxWindow: (m) => `Max available: ${m} min`,
    selectedManifest: (count) => `Selected Flight Plan (${count} ${count === 1 ? 'item' : 'items'})`,
    addonFlightTime: (m) => `+${m} min flight time`,
    sessionUpgrade: 'Session upgrade',
    removeAddonAria: (name) => `Remove ${name}`,
    expressManifestLegend: 'Pilot in Command Details',
    comboBadgeDuration: (badge, m) => `${badge} • ${m}m`,
    percentOff: (pct) => `${pct}% off`,
    comboTotal: (m) => `Bundle Total (${m}m):`,
    noOpenDurationSlotsToday: (m) => `No open ${m}-min times today`,
    needsDurationMaxSlot: (need, max) => `Requires ${need} min (max ${max} min at this time)`,
    comboActiveReset: 'Bundle applied (Remove)',
    applyCombo: (price) => `Apply Bundle (${price})`,
    plusMinutesLong: (m) => `+${m} min`,
    worldTrioRoute: 'World Trio route',
    cockpitModule: 'Cockpit module',
    guestExtra: 'Guest extra',
    exceedsSlotWindow: (max, start) => (start ? `Exceeds the ${max}-min window available at ${start}` : `Exceeds the ${max}-min window available`),
    extendsFlightBy: (m) => `Extends flight by +${m} min`,
    includedDuringSession: 'Included during session',
    addedToFlight: 'Added to Flight',
    addToFlight: 'Add to Flight',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'Most popular', title: 'Cold & Dark Startup and Classical EU Trio', subtitle: 'Full 120-min flight combining Cold & Dark startup (+30m) with Heathrow, CDG, and Schiphol (+40m)', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'Weather challenge', title: 'Crosswind Storm and Extreme World Approaches', subtitle: 'Full 120-min flight combining live gusts and guided storm landings (+30m) with Paro, Hong Kong Kai Tak, and Innsbruck (+25m)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'Shared flight', title: 'Mediterranean Islands Trio with Extra Cockpit Guest', subtitle: 'Extended flight combining Corfu, Skiathos, and Nice approaches (+40m) with one additional cockpit observer', addonIds: MED_ADDONS },
    ],
  },
  he: {
    heroBadgePrimary: 'קוקפיט בואינג 737 MAX',
    heroBadgeSecondary: '• אישור מיידי',
    heroSpecsPill: '● תא טייס 1:1 של Boeing 737 MAX-8 • תל אביב (גרשון שץ 36) • גיל 10+',
    buyBoxTitle: 'סיכום הזמנת הטיסה',
    vatAndInstructor: 'כולל מע״מ • בהנחיית טייס ומדריך מנוסה',
    totalFlightLabel: 'משך טיסה כולל',
    minutesLong: (m) => `${m} דק׳`,
    minutesCompact: (m) => `${m} דק׳`,
    durationBreakdown: (base, addons) => `${base} + ${addons} דק׳`,
    statusLabel: 'סטטוס:',
    statusReady: 'זמין — תא הטייס מוכן',
    statusSelectSlot: 'בחרו שעת המראה',
    dateLabel: 'תאריך:',
    runwayWindowLabel: 'חלון מסלול:',
    slotTimeUsed: (m) => `זמן משבצת בשימוש: ${m} דק׳`,
    maxWindow: (m) => `חלון מקסימלי: ${m} דק׳`,
    selectedManifest: (count) => `מניפסט טיסה שנבחר (${count} ${count === 1 ? 'פריט' : 'פריטים'})`,
    addonFlightTime: (m) => `תוספת ${m} דק׳ לזמן הטיסה`,
    sessionUpgrade: 'שדרוג למפגש',
    removeAddonAria: (name) => `הסרת ${name}`,
    expressManifestLegend: 'פרטי הקברניט להזמנה מהירה',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} דק׳`,
    percentOff: (pct) => `${pct}% הנחה`,
    comboTotal: (m) => `סה״כ לשילוב (${m} דק׳):`,
    noOpenDurationSlotsToday: (m) => `אין משבצות פנויות ל-${m} דק׳ היום`,
    needsDurationMaxSlot: (need, max) => `נדרשות ${need} דק׳ (מקסימום ${max} דק׳ במשבצת)`,
    comboActiveReset: 'שילוב פעיל (לחצו לאיפוס)',
    applyCombo: (price) => `החלת שילוב (${price})`,
    plusMinutesLong: (m) => `+${m} דק׳`,
    worldTrioRoute: 'שלישיית יעדים',
    cockpitModule: 'מודול תא טייס',
    guestExtra: 'תוספת אורח',
    exceedsSlotWindow: (max, start) => (start ? `חורג מחלון ${max} דק׳ בשעה ${start}` : `חורג מחלון ${max} דק׳`),
    extendsFlightBy: (m) => `מאריך את הטיסה ב-${m} דק׳`,
    includedDuringSession: 'כלול במהלך המפגש',
    addedToFlight: 'נוסף לטיסה',
    addToFlight: 'הוספה לטיסה',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'הכי פופולרי', title: 'התנעה קרה (Cold & Dark) ושלישיית אירופה הקלאסית', subtitle: 'חבילת 120 דק׳ הכוללת הפעלת ה-737 MAX מתא טייס כבוי וגישות להית׳רו, CDG וסכיפהול', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'אתגר מזג אוויר', title: 'סופת רוחות צד עם גישות אקסטרים בעולם', subtitle: 'חבילת 120 דק׳ הכוללת משבי רוח ונחיתה מודרכת בסערה (+30 דק׳) עם פארו, קאי טאק הונג קונג ואינסברוק (+25 דק׳)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'טיסה משותפת', title: 'שלישיית איי הים התיכון ואורח נוסף בתא הטייס', subtitle: 'שדרוג משך הטיסה עם גישות לקורפו, סקיאתוס וניס ומושב משקיף נוסף בתא הטייס', addonIds: MED_ADDONS },
    ],
  },
  ru: {
    heroBadgePrimary: 'Кабина Boeing 737 MAX',
    heroBadgeSecondary: '• Мгновенное подтверждение',
    heroSpecsPill: '● Boeing 737 MAX-8 в масштабе 1:1 • Тель-Авив (ул. Гершона Шаца, 36) • от 10 лет',
    buyBoxTitle: 'Сводка бронирования',
    vatAndInstructor: 'НДС включён • с лицензированным пилотом-инструктором авиалайнера',
    totalFlightLabel: 'Общее время',
    minutesLong: (m) => `${m} мин`,
    minutesCompact: (m) => `${m} мин`,
    durationBreakdown: (base, addons) => `${base} + ${addons} мин`,
    statusLabel: 'Статус:',
    statusReady: 'Свободно — кабина готова',
    statusSelectSlot: 'Выберите время вылета',
    dateLabel: 'Дата:',
    runwayWindowLabel: 'Время вылета:',
    slotTimeUsed: (m) => `Время полёта: ${m} мин`,
    maxWindow: (m) => `Доступно до: ${m} мин`,
    selectedManifest: (count) => {
      const mod10 = count % 10;
      const mod100 = count % 100;
      const noun =
        mod10 === 1 && mod100 !== 11
          ? 'позиция'
          : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
            ? 'позиции'
            : 'позиций';
      return `Состав полёта (${count} ${noun})`;
    },
    addonFlightTime: (m) => `+${m} мин к полёту`,
    sessionUpgrade: 'Опция полёта',
    removeAddonAria: (name) => `Убрать «${name}»`,
    expressManifestLegend: 'Данные пилота (КВС)',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} мин`,
    percentOff: (pct) => `−${pct}%`,
    comboTotal: (m) => `Итого за набор (${m} мин):`,
    noOpenDurationSlotsToday: (m) => `Сегодня нет свободных окон на ${m} мин`,
    needsDurationMaxSlot: (need, max) => `Нужно ${need} мин (в этом окне до ${max} мин)`,
    comboActiveReset: 'Комбинация выбрана (сбросить)',
    applyCombo: (price) => `Выбрать (${price})`,
    plusMinutesLong: (m) => `+${m} мин`,
    worldTrioRoute: 'Маршрут «Три аэропорта»',
    cockpitModule: 'Модуль кабины',
    guestExtra: 'Для гостей',
    exceedsSlotWindow: (max, start) => (start ? `Не помещается в окно ${max} мин на ${start}` : `Не помещается в окно ${max} мин`),
    extendsFlightBy: (m) => `Продлевает полёт на ${m} мин`,
    includedDuringSession: 'Входит в сеанс',
    addedToFlight: 'В плане полёта',
    addToFlight: 'Добавить в полёт',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'Выбор гостей', title: 'Запуск Cold & Dark и классическая Европа', subtitle: 'Полные 120 мин: запуск Boeing 737 MAX из обесточенной кабины (+30 мин) и заходы в Хитроу, Шарль-де-Голль и Схипхол (+40 мин)', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'Погодный вызов', title: 'Шторм с боковым ветром и экстремальные заходы', subtitle: 'Полные 120 мин: порывистый ветер и посадка в шторм с инструктором (+30 мин), а также Паро, гонконгский Кай-Так и Инсбрук (+25 мин)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'Для компании', title: 'Острова Средиземноморья и дополнительный гость', subtitle: 'Продлённый полёт: заходы на Корфу, Скиатос и в Ниццу (+40 мин) — плюс ещё один наблюдатель в кабине', addonIds: MED_ADDONS },
    ],
  },
  fr: {
    heroBadgePrimary: 'Cockpit Boeing 737 MAX',
    heroBadgeSecondary: '• Confirmation immédiate',
    heroSpecsPill: '● Boeing 737 MAX-8 échelle 1:1 • Tel-Aviv (Gershon Shatz 36) • Dès 10 ans',
    buyBoxTitle: 'Récapitulatif de réservation',
    vatAndInstructor: 'TVA incluse • Pilote instructeur breveté inclus',
    totalFlightLabel: 'Durée totale',
    minutesLong: (m) => `${m} min`,
    minutesCompact: (m) => `${m} min`,
    durationBreakdown: (base, addons) => `${base} + ${addons} min`,
    statusLabel: 'Statut :',
    statusReady: 'Disponible — Cockpit prêt',
    statusSelectSlot: 'Choisir un créneau de départ',
    dateLabel: 'Date :',
    runwayWindowLabel: 'Créneau piste :',
    slotTimeUsed: (m) => `Temps utilisé : ${m} min`,
    maxWindow: (m) => `Fenêtre max : ${m} min`,
    selectedManifest: (count) => `Manifeste de vol (${count} ${count === 1 ? 'élément' : 'éléments'})`,
    addonFlightTime: (m) => `+${m} min de vol`,
    sessionUpgrade: 'Option de séance',
    removeAddonAria: (name) => `Retirer ${name}`,
    expressManifestLegend: 'Coordonnées express du commandant',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} min`,
    percentOff: (pct) => `-${pct}%`,
    comboTotal: (m) => `Total du pack (${m} min) :`,
    noOpenDurationSlotsToday: (m) => `Aucun créneau de ${m} min aujourd’hui`,
    needsDurationMaxSlot: (need, max) => `${need} min requises (max ${max} min sur ce créneau)`,
    comboActiveReset: 'Pack actif (cliquer pour réinitialiser)',
    applyCombo: (price) => `Appliquer le pack (${price})`,
    plusMinutesLong: (m) => `+${m} min`,
    worldTrioRoute: 'Trio d’aéroports',
    cockpitModule: 'Module cockpit',
    guestExtra: 'Option invité',
    exceedsSlotWindow: (max, start) => (start ? `Dépasse la fenêtre de ${max} min à ${start}` : `Dépasse la fenêtre de ${max} min`),
    extendsFlightBy: (m) => `Prolonge le vol de ${m} min`,
    includedDuringSession: 'Inclus pendant la séance',
    addedToFlight: 'Ajouté au vol',
    addToFlight: 'Ajouter au vol',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'Le plus choisi', title: 'Démarrage Cold & Dark et trio Europe classique', subtitle: 'Formule complète 120 min incluant la mise sous tension du 737 MAX cockpit éteint et les approches Heathrow, CDG et Schiphol', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'Défi météo', title: 'Tempête avec vent de travers et approches extrêmes', subtitle: 'Formule complète 120 min incluant rafales en direct et atterrissage guidé en tempête (+30 min), plus Paro, Hong Kong Kai Tak et Innsbruck (+25 min)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'Vol partagé', title: 'Trio îles de Méditerranée et invité supplémentaire', subtitle: 'Formule étendue incluant les approches Corfou, Skiathos et Nice avec un observateur supplémentaire en cockpit', addonIds: MED_ADDONS },
    ],
  },
  ar: {
    heroBadgePrimary: 'قمرة بوينغ 737 MAX',
    heroBadgeSecondary: '• تأكيد فوري',
    heroSpecsPill: '● قمرة Boeing 737 MAX-8 بمقياس 1:1 • تل أبيب (غرشون شاتس 36) • من عمر 10 سنوات',
    buyBoxTitle: 'ملخص حجز الرحلة',
    vatAndInstructor: 'شامل ضريبة القيمة المضافة • بإشراف طيار مرخص عامل',
    totalFlightLabel: 'إجمالي الرحلة',
    minutesLong: (m) => `${m} دقيقة`,
    minutesCompact: (m) => `${m} د`,
    durationBreakdown: (base, addons) => `${base} + ${addons} د`,
    statusLabel: 'الحالة:',
    statusReady: 'متاح — قمرة القيادة جاهزة',
    statusSelectSlot: 'اختر موعد الإقلاع',
    dateLabel: 'التاريخ:',
    runwayWindowLabel: 'نافذة المدرج:',
    slotTimeUsed: (m) => `الوقت المستخدم: ${m} د`,
    maxWindow: (m) => `أقصى نافذة: ${m} د`,
    selectedManifest: (count) => `ملخص الرحلة المختارة (${count} ${count === 1 ? 'عنصر' : 'عناصر'})`,
    addonFlightTime: (m) => `+${m} دقيقة وقت طيران`,
    sessionUpgrade: 'ترقية للجلسة',
    removeAddonAria: (name) => `إزالة ${name}`,
    expressManifestLegend: 'بيانات القبطان السريعة',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} د`,
    percentOff: (pct) => `خصم ${pct}%`,
    comboTotal: (m) => `إجمالي الباقة (${m} د):`,
    noOpenDurationSlotsToday: (m) => `لا توجد مواعيد متاحة لمدة ${m} دقيقة اليوم`,
    needsDurationMaxSlot: (need, max) => `يتطلب ${need} د (الحد الأقصى ${max} د في هذا الموعد)`,
    comboActiveReset: 'الباقة مفعّلة (انقر لإعادة الضبط)',
    applyCombo: (price) => `تطبيق الباقة (${price})`,
    plusMinutesLong: (m) => `+${m} دقيقة`,
    worldTrioRoute: 'مسار ثلاثي عالمي',
    cockpitModule: 'وحدة قمرة القيادة',
    guestExtra: 'إضافة مرافق',
    exceedsSlotWindow: (max, start) => (start ? `يتجاوز نافذة ${max} د عند ${start}` : `يتجاوز نافذة ${max} د`),
    extendsFlightBy: (m) => `يمدّد الرحلة بمقدار ${m} دقيقة`,
    includedDuringSession: 'مشمول خلال الجلسة',
    addedToFlight: 'تمت الإضافة للرحلة',
    addToFlight: 'أضف إلى الرحلة',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'الأكثر طلباً', title: 'تشغيل Cold & Dark مع ثلاثية أوروبا الكلاسيكية', subtitle: 'باقة 120 دقيقة تشمل تشغيل 737 MAX من قمرة مطفأة بالكامل والهبوط في هيثرو وCDG وسخيبول', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'تحدي الطقس', title: 'عاصفة رياح جانبية مع اقترابات عالمية صعبة', subtitle: 'باقة 120 دقيقة تشمل هبات الرياح وهبوطاً موجهاً في العاصفة (+30 دقيقة) مع بارو وهونغ كونغ كاي تاك وإنسبروك (+25 دقيقة)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'رحلة مشتركة', title: 'ثلاثية جزر المتوسط مع مرافق إضافي في القمرة', subtitle: 'ترقية مدة الرحلة مع اقترابات كورفو وسكياثوس ونيس ومراقب إضافي داخل قمرة القيادة', addonIds: MED_ADDONS },
    ],
  },
  es: {
    heroBadgePrimary: 'Cabina Boeing 737 MAX',
    heroBadgeSecondary: '• Confirmación instantánea',
    heroSpecsPill: '● Boeing 737 MAX-8 escala 1:1 • Tel Aviv (Gershon Shatz 36) • Edad 10+',
    buyBoxTitle: 'Resumen de reserva de vuelo',
    vatAndInstructor: 'IVA incluido • Piloto instructor con licencia incluido',
    totalFlightLabel: 'Vuelo total',
    minutesLong: (m) => `${m} min`,
    minutesCompact: (m) => `${m} min`,
    durationBreakdown: (base, addons) => `${base} + ${addons} min`,
    statusLabel: 'Estado:',
    statusReady: 'Disponible — Cabina lista',
    statusSelectSlot: 'Selecciona un horario de salida',
    dateLabel: 'Fecha:',
    runwayWindowLabel: 'Franja en pista:',
    slotTimeUsed: (m) => `Tiempo usado: ${m} min`,
    maxWindow: (m) => `Ventana máx.: ${m} min`,
    selectedManifest: (count) => `Manifiesto de vuelo (${count} ${count === 1 ? 'elemento' : 'elementos'})`,
    addonFlightTime: (m) => `+${m} min de vuelo`,
    sessionUpgrade: 'Mejora de sesión',
    removeAddonAria: (name) => `Quitar ${name}`,
    expressManifestLegend: 'Datos exprés del comandante',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} min`,
    percentOff: (pct) => `${pct}% dto.`,
    comboTotal: (m) => `Total del combo (${m} min):`,
    noOpenDurationSlotsToday: (m) => `Sin horarios de ${m} min disponibles hoy`,
    needsDurationMaxSlot: (need, max) => `Requiere ${need} min (máx. ${max} min en la franja)`,
    comboActiveReset: 'Combo activo (clic para restablecer)',
    applyCombo: (price) => `Aplicar combo (${price})`,
    plusMinutesLong: (m) => `+${m} min`,
    worldTrioRoute: 'Trío de aeropuertos',
    cockpitModule: 'Módulo de cabina',
    guestExtra: 'Extra acompañante',
    exceedsSlotWindow: (max, start) => (start ? `Supera la ventana de ${max} min a las ${start}` : `Supera la ventana de ${max} min`),
    extendsFlightBy: (m) => `Amplía el vuelo en ${m} min`,
    includedDuringSession: 'Incluido durante la sesión',
    addedToFlight: 'Añadido al vuelo',
    addToFlight: 'Añadir al vuelo',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'Más popular', title: 'Arranque Cold & Dark y trío europeo clásico', subtitle: 'Sesión completa de 120 min con arranque del 737 MAX desde cabina apagada y aproximaciones a Heathrow, CDG y Schiphol', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'Reto meteorológico', title: 'Tormenta con viento cruzado y aproximaciones extremas', subtitle: 'Sesión completa de 120 min con ráfagas en vivo y aterrizaje guiado en tormenta (+30 min) junto a Paro, Hong Kong Kai Tak e Innsbruck (+25 min)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'Vuelo compartido', title: 'Trío islas del Mediterráneo y acompañante extra en cabina', subtitle: 'Paquete ampliado con aproximaciones a Corfú, Skíathos y Niza junto a un observador adicional en cabina', addonIds: MED_ADDONS },
    ],
  },
  de: {
    heroBadgePrimary: 'Boeing 737 MAX Cockpit',
    heroBadgeSecondary: '• Sofortige Bestätigung',
    heroSpecsPill: '● Boeing 737 MAX-8 im Maßstab 1:1 • Tel Aviv (Gershon Shatz 36) • Ab 10 Jahren',
    buyBoxTitle: 'Flugbuchungsübersicht',
    vatAndInstructor: 'Inkl. MwSt. • Lizenzierter Pilot inklusive',
    totalFlightLabel: 'Gesamtflugzeit',
    minutesLong: (m) => `${m} Min.`,
    minutesCompact: (m) => `${m} Min.`,
    durationBreakdown: (base, addons) => `${base} + ${addons} Min.`,
    statusLabel: 'Status:',
    statusReady: 'Verfügbar — Cockpit bereit',
    statusSelectSlot: 'Abflugzeit wählen',
    dateLabel: 'Datum:',
    runwayWindowLabel: 'Zeitfenster:',
    slotTimeUsed: (m) => `Belegte Slot-Zeit: ${m} Min.`,
    maxWindow: (m) => `Max. Fenster: ${m} Min.`,
    selectedManifest: (count) => `Ausgewähltes Flugmanifest (${count} ${count === 1 ? 'Position' : 'Positionen'})`,
    addonFlightTime: (m) => `+${m} Min. Flugzeit`,
    sessionUpgrade: 'Sitzungs-Upgrade',
    removeAddonAria: (name) => `${name} entfernen`,
    expressManifestLegend: 'Express-Kapitänsdaten',
    comboBadgeDuration: (badge, m) => `${badge} • ${m} Min.`,
    percentOff: (pct) => `${pct}% Rabatt`,
    comboTotal: (m) => `Kombi-Gesamtpreis (${m} Min.):`,
    noOpenDurationSlotsToday: (m) => `Heute keine freien ${m}-Min.-Slots`,
    needsDurationMaxSlot: (need, max) => `Benötigt ${need} Min. (max. ${max} Min. im Slot)`,
    comboActiveReset: 'Kombi aktiv (klicken zum Zurücksetzen)',
    applyCombo: (price) => `Kombi anwenden (${price})`,
    plusMinutesLong: (m) => `+${m} Min.`,
    worldTrioRoute: 'Welt-Trio-Route',
    cockpitModule: 'Cockpit-Modul',
    guestExtra: 'Begleitperson-Extra',
    exceedsSlotWindow: (max, start) => (start ? `Überschreitet das ${max}-Min.-Fenster um ${start}` : `Überschreitet das ${max}-Min.-Fenster`),
    extendsFlightBy: (m) => `Verlängert den Flug um ${m} Min.`,
    includedDuringSession: 'Während der Sitzung enthalten',
    addedToFlight: 'Zum Flug hinzugefügt',
    addToFlight: 'Zum Flug hinzufügen',
    quickCombos: [
      { id: 'combo-eu-captain', badge: 'Am beliebtesten', title: 'Cold & Dark-Start und Klassisches EU-Trio', subtitle: 'Komplette 120-Min.-Session mit 737 MAX-Start aus dem dunklen Cockpit sowie Anflügen auf Heathrow, CDG und Schiphol', addonIds: EU_ADDONS },
      { id: 'combo-extreme-ops', badge: 'Wetter-Challenge', title: 'Seitenwind-Sturm und weltweite Extrem-Anflüge', subtitle: 'Komplette 120-Min.-Session mit Böen und begleitetem Sturmanflug (+30 Min.) sowie Paro, Hongkong Kai Tak und Innsbruck (+25 Min.)', addonIds: EXTREME_ADDONS },
      { id: 'combo-med-guest', badge: 'Gemeinsamer Flug', title: 'Mittelmeer-Inseln-Trio und zusätzlicher Cockpit-Gast', subtitle: 'Erweitertes Flugpaket mit Anflügen auf Korfu, Skiathos und Nizza samt einer weiteren Begleitperson im Cockpit', addonIds: MED_ADDONS },
    ],
  },
};
