import type { Language } from '@/lib/i18n/translations';
import { sanitizePackageTitle } from './mission-calculator';

export interface PackageSelectorIdentity {
  name: string;
  hook: string;
  flag?: string;
}

export interface SchedulerStep1Copy {
  selectDate: string;
  selectMission: string;
  selectProBlock: string;
  selectTime: string;
  viewWeek: string;
  viewMonth: string;
  previousMonth: string;
  nextMonth: string;
  checkNextDay: string;
  morning: string;
  afternoon: string;
  evening: string;
  recommended: string;
  availableCount: string;
  noSlotsForDuration: string;
  zeroSlotsToday: string;
  tryMission: (name: string, minutes: number) => string;
  guestsIncluded: (seats: number) => string;
  captainIncluded: string;
  missionLockedLabel: string;
  changeFlightLength: string;
  hideFlightLengths: string;
  addMoreUpgradesCta: string;
  includedInTier: (minutes: number) => string;
  saveBadge: (savingsFormatted: string) => string;
  minutesShort: (minutes: number) => string;
  dayNamesShort: string[];
  monthNames: string[];
}

type KnownPackageId =
  | 'pkg-discovery-30'
  | 'pkg-promo-45'
  | 'pkg-captain-60'
  | 'pkg-ultimate-90'
  | 'pkg-grand-120'
  | 'pkg-pro-60'
  | 'pkg-pro-90'
  | 'pkg-assessment-prep-120'
  | 'pkg-fear-of-flying-90'
  | 'pkg-corporate-crm';

const PACKAGE_IDENTITIES: Record<Language, Record<KnownPackageId, PackageSelectorIdentity>> = {
  en: {
    'pkg-discovery-30': { name: 'Discovery Flight', hook: 'Takeoff, flight & manual landing' },
    'pkg-promo-45': { name: 'Daytime Special', hook: '2 landings · Sun–Tue 10:00–18:00', flag: 'Promo' },
    'pkg-captain-60': { name: "Captain's Command", hook: 'Takeoff + 1 World Trio (3 airports)', flag: 'Most Popular' },
    'pkg-ultimate-90': { name: "Captains' Challenge", hook: '2 World Trios · 1–2 pilots', flag: 'Best Value' },
    'pkg-grand-120': { name: 'Grand Odyssey', hook: 'Full 2-hr command · 2 Trios & ops', flag: 'Flagship' },
    'pkg-pro-60': { name: 'Airline Interview Prep 60 PRO', hook: 'Raw Data & precision ILS/RNAV' },
    'pkg-pro-90': { name: 'Airline Interview Prep 90 PRO', hook: 'Full airline screening & V1 cut', flag: 'Most Popular PRO' },
    'pkg-assessment-prep-120': { name: 'Airline Interview Prep 120 PRO', hook: 'Full 2-hr checkride & PF/PM rotation', flag: 'Full Block' },
    'pkg-fear-of-flying-90': { name: 'Fear of Flying', hook: 'Calm 1-on-1 captain flight coaching' },
    'pkg-corporate-crm': { name: 'Corporate CRM Workshop', hook: 'Executive leadership & cockpit teamwork' },
  },
  he: {
    'pkg-discovery-30': { name: 'טיסת היכרות', hook: 'המראה, הטסה ונחיתה ידנית' },
    'pkg-promo-45': { name: 'מבצע צהריים', hook: '2 נחיתות · א׳–ג׳ 10:00–18:00', flag: 'מבצע' },
    'pkg-captain-60': { name: 'פיקוד קברניט', hook: 'המראה + שלישיית שדות עולמית', flag: 'הנבחר ביותר' },
    'pkg-ultimate-90': { name: 'אתגר הקברניטים', hook: '2 שלישיות עולמיות · 1–2 טייסים', flag: 'משתלם ביותר' },
    'pkg-grand-120': { name: 'אודיסיאת הקברניט', hook: 'שעתיים מלאות · 2 שלישיות ומודולים', flag: 'חוויית הדגל' },
    'pkg-pro-60': { name: 'הכנה למבדק 60 PRO', hook: 'הטסה ידנית Raw Data וגישות ILS' },
    'pkg-pro-90': { name: 'הכנה למבדק 90 PRO', hook: 'סימולציית מבדק מלאה ותקלת V1', flag: 'הנבחר למועמדים' },
    'pkg-assessment-prep-120': { name: 'הכנה למבדק 120 PRO', hook: 'שעתיים מלאות · סבבי PF/PM וחירום', flag: 'בלוק מלא' },
    'pkg-fear-of-flying-90': { name: 'התמודדות עם פחד טיסה', hook: 'ליווי רגוע ואישי בתא הטייס עם קברניט' },
    'pkg-corporate-crm': { name: 'סדנת CRM ומנהיגות', hook: 'קבלת החלטות ועבודת צוות בתא הטייס' },
  },
  ru: {
    'pkg-discovery-30': { name: 'Ознакомительный полёт', hook: 'Взлёт, пилотирование и ручная посадка' },
    'pkg-promo-45': { name: 'Дневной спецтариф', hook: '2 посадки · Вс–Вт 10:00–18:00', flag: 'Акция' },
    'pkg-captain-60': { name: 'Командир экипажа', hook: 'Взлёт + 1 мировое трио (3 аэропорта)', flag: 'Выбор гостей' },
    'pkg-ultimate-90': { name: 'Вызов командиров', hook: '2 мировых трио · 1–2 пилота', flag: 'Лучшая выгода' },
    'pkg-grand-120': { name: 'Большая одиссея', hook: 'Полные 2 часа · 2 трио и модули', flag: 'Флагман' },
    'pkg-pro-60': { name: 'Подготовка 60 PRO', hook: 'Raw Data и точные заходы ILS/RNAV' },
    'pkg-pro-90': { name: 'Подготовка 90 PRO', hook: 'Полный тренажёрный отбор и отказ на V1', flag: 'Выбор пилотов' },
    'pkg-assessment-prep-120': { name: 'Подготовка 120 PRO', hook: 'Полные 2 часа · смена PF/PM и QRH', flag: 'Полный блок' },
    'pkg-fear-of-flying-90': { name: 'Преодоление аэрофобии', hook: 'Спокойный коучинг 1-на-1 с командиром' },
    'pkg-corporate-crm': { name: 'Корпоративный CRM-тренинг', hook: 'Лидерство и командные решения в кабине' },
  },
  fr: {
    'pkg-discovery-30': { name: 'Vol Découverte', hook: 'Décollage, pilotage et atterrissage manuel' },
    'pkg-promo-45': { name: 'Offre Journée', hook: '2 atterrissages · Dim–Mar 10:00–18:00', flag: 'Promo' },
    'pkg-captain-60': { name: 'Commandement du Capitaine', hook: 'Décollage + 1 trio mondial (3 aéroports)', flag: 'Le plus choisi' },
    'pkg-ultimate-90': { name: 'Défi des Commandants', hook: '2 trios mondiaux · 1–2 pilotes', flag: 'Meilleur rapport' },
    'pkg-grand-120': { name: 'Grande Odyssée', hook: '2 h complètes · 2 trios et modules', flag: 'Expérience phare' },
    'pkg-pro-60': { name: 'Prépa Sélection 60 PRO', hook: 'Raw Data et approches ILS/RNAV' },
    'pkg-pro-90': { name: 'Prépa Sélection 90 PRO', hook: 'Évaluation complète et panne à V1', flag: 'Choix candidats' },
    'pkg-assessment-prep-120': { name: 'Prépa Sélection 120 PRO', hook: '2 h complètes · rotation PF/PM et QRH', flag: 'Bloc complet' },
    'pkg-fear-of-flying-90': { name: 'Peur de l’avion', hook: 'Accompagnement serein 1-à-1 avec commandant' },
    'pkg-corporate-crm': { name: 'Atelier CRM Entreprise', hook: 'Leadership et travail d’équipe en cockpit' },
  },
  ar: {
    'pkg-discovery-30': { name: 'رحلة استكشافية', hook: 'إقلاع وقيادة وهبوط يدوي' },
    'pkg-promo-45': { name: 'عرض النهار الخاص', hook: 'هبوطان · الأحد–الثلاثاء 10:00–18:00', flag: 'عرض' },
    'pkg-captain-60': { name: 'قيادة القبطان', hook: 'إقلاع + ثلاثية عالمية (3 مطارات)', flag: 'الأكثر اختياراً' },
    'pkg-ultimate-90': { name: 'تحدي القباطنة', hook: 'ثلاثيتان عالميتان · طيار أو طياران', flag: 'أفضل قيمة' },
    'pkg-grand-120': { name: 'ملحمة القبطان الكبرى', hook: 'ساعتان كاملتان · ثلاثيتان ووحدات متقدمة', flag: 'التجربة الرائدة' },
    'pkg-pro-60': { name: 'تحضير المقابلة 60 PRO', hook: 'طيران يدوي Raw Data ومقاربات ILS' },
    'pkg-pro-90': { name: 'تحضير المقابلة 90 PRO', hook: 'محاكاة تقييم كاملة وعطل V1', flag: 'خيار المرشحين' },
    'pkg-assessment-prep-120': { name: 'تحضير المقابلة 120 PRO', hook: 'ساعتان كاملتان · تناوب PF/PM والطوارئ', flag: 'جلسة كاملة' },
    'pkg-fear-of-flying-90': { name: 'التغلب على رهبة الطيران', hook: 'تدريب هادئ وفردي في القمرة مع قبطان' },
    'pkg-corporate-crm': { name: 'ورشة CRM للقيادة والشركات', hook: 'القيادة والعمل الجماعي داخل قمرة القيادة' },
  },
  es: {
    'pkg-discovery-30': { name: 'Vuelo de Descubrimiento', hook: 'Despegue, pilotaje y aterrizaje manual' },
    'pkg-promo-45': { name: 'Especial de Día', hook: '2 aterrizajes · Dom–Mar 10:00–18:00', flag: 'Promo' },
    'pkg-captain-60': { name: 'Mando del Capitán', hook: 'Despegue + 1 trío mundial (3 aeropuertos)', flag: 'Más popular' },
    'pkg-ultimate-90': { name: 'Desafío de Capitanes', hook: '2 tríos mundiales · 1–2 pilotos', flag: 'Mejor valor' },
    'pkg-grand-120': { name: 'Gran Odisea', hook: '2 h completas · 2 tríos y módulos', flag: 'Insignia' },
    'pkg-pro-60': { name: 'Prep. Entrevista 60 PRO', hook: 'Raw Data y aproximaciones ILS/RNAV' },
    'pkg-pro-90': { name: 'Prep. Entrevista 90 PRO', hook: 'Evaluación completa y fallo en V1', flag: 'Más elegido PRO' },
    'pkg-assessment-prep-120': { name: 'Prep. Entrevista 120 PRO', hook: '2 h completas · rotación PF/PM y QRH', flag: 'Bloque completo' },
    'pkg-fear-of-flying-90': { name: 'Miedo a Volar', hook: 'Acompañamiento sereno 1-a-1 con capitán' },
    'pkg-corporate-crm': { name: 'Taller CRM Corporativo', hook: 'Liderazgo y trabajo en equipo en cabina' },
  },
  de: {
    'pkg-discovery-30': { name: 'Entdeckerflug', hook: 'Start, Handflug & manuelle Landung' },
    'pkg-promo-45': { name: 'Tages-Special', hook: '2 Landungen · So–Di 10:00–18:00', flag: 'Aktion' },
    'pkg-captain-60': { name: 'Kapitänskommando', hook: 'Start + 1 Welt-Trio (3 Flughäfen)', flag: 'Beliebteste Wahl' },
    'pkg-ultimate-90': { name: 'Kapitäns-Challenge', hook: '2 Welt-Trios · 1–2 Piloten', flag: 'Bestes Preis-Leistung' },
    'pkg-grand-120': { name: 'Große Odyssee', hook: 'Volle 2 Std. · 2 Trios & Module', flag: 'Flaggschiff' },
    'pkg-pro-60': { name: 'Assessment-Prep 60 PRO', hook: 'Raw Data & präzise ILS/RNAV-Anflüge' },
    'pkg-pro-90': { name: 'Assessment-Prep 90 PRO', hook: 'Komplettes Screening & V1-Ausfall', flag: 'Top-Wahl PRO' },
    'pkg-assessment-prep-120': { name: 'Assessment-Prep 120 PRO', hook: '2 Std. Checkride & PF/PM-Wechsel', flag: 'Vollblock' },
    'pkg-fear-of-flying-90': { name: 'Flugangst-Coaching', hook: 'Ruhiges 1-zu-1-Coaching mit Flugkapitän' },
    'pkg-corporate-crm': { name: 'Corporate CRM-Workshop', hook: 'Führung & Teamwork im Airline-Cockpit' },
  },
};

export function getPackageIdentity(
  packageId: string,
  language: Language,
  fallbackTitle?: string
): PackageSelectorIdentity {
  const localeMap = PACKAGE_IDENTITIES[language] ?? PACKAGE_IDENTITIES.en;
  const hit = localeMap[packageId as KnownPackageId] ?? PACKAGE_IDENTITIES.en[packageId as KnownPackageId];
  if (hit) return hit;
  return { name: fallbackTitle ? sanitizePackageTitle(fallbackTitle) : packageId, hook: '' };
}

export const SCHEDULER_STEP1_COPY: Record<Language, SchedulerStep1Copy> = {
  en: {
    selectDate: '1. Select Date',
    selectMission: '2. Choose Your Flight Mission',
    selectProBlock: '2. Choose Assessment Block',
    selectTime: '3. Select Departure Time',
    viewWeek: 'Week',
    viewMonth: 'Month',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    checkNextDay: 'Check Next Day →',
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    recommended: 'Best Match',
    availableCount: 'slots available',
    noSlotsForDuration: 'No open times for this mission on the selected date.',
    zeroSlotsToday: '0 slots today',
    tryMission: (name, minutes) => `Switch to ${name} (${minutes}m)`,
    guestsIncluded: (seats) => (seats <= 1 ? '1 guest included in cockpit' : `Up to ${seats} guests included`),
    captainIncluded: '1-on-1 Airline Captain Instructor',
    missionLockedLabel: 'Locked mission',
    changeFlightLength: 'Change flight length',
    hideFlightLengths: 'Hide flight lengths',
    addMoreUpgradesCta: '+ Add Cold & Dark, IFR Weather, or Extra Guest (120m Promo)',
    includedInTier: (minutes) => `Included in ${minutes}m`,
    saveBadge: (s) => `Save ${s}`,
    minutesShort: (minutes) => `${minutes} min`,
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  he: {
    selectDate: '1. בחירת תאריך',
    selectMission: '2. בחירת משימת הטיסה',
    selectProBlock: '2. בחירת בלוק מבדק',
    selectTime: '3. בחירת שעת המראה',
    viewWeek: 'שבוע',
    viewMonth: 'חודש',
    previousMonth: 'החודש הקודם',
    nextMonth: 'החודש הבא',
    checkNextDay: 'בדיקת היום הבא ←',
    morning: 'בוקר',
    afternoon: 'צהריים',
    evening: 'ערב',
    recommended: 'מומלץ',
    availableCount: 'שעות פנויות',
    noSlotsForDuration: 'אין שעות פנויות למשך טיסה זה בתאריך שנבחר.',
    zeroSlotsToday: '0 מקומות היום',
    tryMission: (name, minutes) => `מעבר אל ${name} (${minutes} דק׳)`,
    guestsIncluded: (seats) => (seats <= 1 ? 'מלווה 1 בקוקפיט ללא תוספת' : `עד ${seats} מלווים בקוקפיט ללא תוספת`),
    captainIncluded: 'הדרכה אישית עם קברניט',
    missionLockedLabel: 'משימה נעולה',
    changeFlightLength: 'שינוי אורך טיסה',
    hideFlightLengths: 'הסתרת אורכי טיסה',
    addMoreUpgradesCta: '+ הוספת Cold & Dark, מזג אוויר IFR או מלווה נוסף (מבצע 120 דק׳)',
    includedInTier: (minutes) => `כלול ב-${minutes} דק׳`,
    saveBadge: (s) => `חיסכון ${s}`,
    minutesShort: (minutes) => `${minutes} דק׳`,
    dayNamesShort: ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'],
    monthNames: ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'],
  },
  ru: {
    selectDate: '1. Выберите дату',
    selectMission: '2. Выберите миссию полёта',
    selectProBlock: '2. Выберите блок подготовки',
    selectTime: '3. Время вылета',
    viewWeek: 'Неделя',
    viewMonth: 'Месяц',
    previousMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    checkNextDay: 'Следующий день →',
    morning: 'Утро',
    afternoon: 'День',
    evening: 'Вечер',
    recommended: 'Рекомендуем',
    availableCount: 'свободных слотов',
    noSlotsForDuration: 'На выбранную дату нет свободных окон для этой миссии.',
    zeroSlotsToday: '0 мест сегодня',
    tryMission: (name, minutes) => `Перейти на «${name}» (${minutes} мин)`,
    guestsIncluded: (seats) => (seats <= 1 ? '1 гость в кабине включён' : `До ${seats} гостей в кабине бесплатно`),
    captainIncluded: 'Инструктор — действующий пилот',
    missionLockedLabel: 'Выбранная миссия',
    changeFlightLength: 'Изменить длительность',
    hideFlightLengths: 'Скрыть варианты',
    addMoreUpgradesCta: '+ Добавить Cold & Dark, погоду IFR или доп. гостя (акция 120 мин)',
    includedInTier: (minutes) => `Включено в ${minutes} мин`,
    saveBadge: (s) => `Выгода ${s}`,
    minutesShort: (minutes) => `${minutes} мин`,
    dayNamesShort: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    monthNames: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  },
  fr: {
    selectDate: '1. Choisir la Date',
    selectMission: '2. Choisir votre mission de vol',
    selectProBlock: '2. Choisir le bloc de sélection',
    selectTime: '3. Heure de Départ',
    viewWeek: 'Semaine',
    viewMonth: 'Mois',
    previousMonth: 'Mois précédent',
    nextMonth: 'Mois suivant',
    checkNextDay: 'Jour suivant →',
    morning: 'Matin',
    afternoon: 'Après-midi',
    evening: 'Soirée',
    recommended: 'Recommandé',
    availableCount: 'créneaux disponibles',
    noSlotsForDuration: 'Aucun créneau disponible pour cette mission à cette date.',
    zeroSlotsToday: '0 place ajd',
    tryMission: (name, minutes) => `Passer à ${name} (${minutes} min)`,
    guestsIncluded: (seats) => (seats <= 1 ? '1 accompagnant inclus en cockpit' : `Jusqu’à ${seats} accompagnants inclus`),
    captainIncluded: 'Commandant de bord instructeur',
    missionLockedLabel: 'Mission sélectionnée',
    changeFlightLength: 'Modifier la durée',
    hideFlightLengths: 'Masquer les durées',
    addMoreUpgradesCta: '+ Ajouter Cold & Dark, météo IFR ou invité supplémentaire (Promo 120 min)',
    includedInTier: (minutes) => `Inclus en ${minutes} min`,
    saveBadge: (s) => `Économisez ${s}`,
    minutesShort: (minutes) => `${minutes} min`,
    dayNamesShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
    monthNames: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
  },
  ar: {
    selectDate: '1. اختر التاريخ',
    selectMission: '2. اختر مهمة الطيران',
    selectProBlock: '2. اختر جلسة التقييم',
    selectTime: '3. وقت الإقلاع',
    viewWeek: 'أسبوع',
    viewMonth: 'الشهر',
    previousMonth: 'الشهر السابق',
    nextMonth: 'الشهر التالي',
    checkNextDay: 'فحص اليوم التالي ←',
    morning: 'الصباح',
    afternoon: 'الظهيرة',
    evening: 'المساء',
    recommended: 'موصى به',
    availableCount: 'مواعيد متاحة',
    noSlotsForDuration: 'لا توجد مواعيد متاحة لهذه المهمة في التاريخ المختار.',
    zeroSlotsToday: '0 مواعيد اليوم',
    tryMission: (name, minutes) => `التبديل إلى ${name} (${minutes} د)`,
    guestsIncluded: (seats) => (seats <= 1 ? 'يشمل مرافقاً واحداً في القمرة' : `يشمل حتى ${seats} مرافقين في القمرة مجاناً`),
    captainIncluded: 'مدرب طيران كابتن طائرة',
    missionLockedLabel: 'المهمة المحددة',
    changeFlightLength: 'تغيير مدة الرحلة',
    hideFlightLengths: 'إخفاء المدد',
    addMoreUpgradesCta: '+ إضافة Cold & Dark أو طقس IFR أو ضيف إضافي (عرض 120 دقيقة)',
    includedInTier: (minutes) => `مشمول في ${minutes} د`,
    saveBadge: (s) => `وفّر ${s}`,
    minutesShort: (minutes) => `${minutes} دقيقة`,
    dayNamesShort: ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
    monthNames: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  },
  es: {
    selectDate: '1. Seleccionar fecha',
    selectMission: '2. Elige tu misión de vuelo',
    selectProBlock: '2. Elige bloque de evaluación',
    selectTime: '3. Hora de salida',
    viewWeek: 'Semana',
    viewMonth: 'Mes',
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    checkNextDay: 'Ver día siguiente →',
    morning: 'Mañana',
    afternoon: 'Tarde',
    evening: 'Noche',
    recommended: 'Mejor opción',
    availableCount: 'horarios disponibles',
    noSlotsForDuration: 'No hay horarios libres para esta misión en la fecha elegida.',
    zeroSlotsToday: '0 plazas hoy',
    tryMission: (name, minutes) => `Cambiar a ${name} (${minutes} min)`,
    guestsIncluded: (seats) => (seats <= 1 ? '1 acompañante incluido en cabina' : `Hasta ${seats} acompañantes incluidos`),
    captainIncluded: 'Instructor capitán de aerolínea 1-a-1',
    missionLockedLabel: 'Misión seleccionada',
    changeFlightLength: 'Cambiar duración',
    hideFlightLengths: 'Ocultar duraciones',
    addMoreUpgradesCta: '+ Añadir Cold & Dark, clima IFR o invitado extra (Promo 120 min)',
    includedInTier: (minutes) => `Incluido en ${minutes} min`,
    saveBadge: (s) => `Ahorra ${s}`,
    minutesShort: (minutes) => `${minutes} min`,
    dayNamesShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    monthNames: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  },
  de: {
    selectDate: '1. Datum wählen',
    selectMission: '2. Flugmission wählen',
    selectProBlock: '2. Assessment-Block wählen',
    selectTime: '3. Abflugzeit wählen',
    viewWeek: 'Woche',
    viewMonth: 'Monat',
    previousMonth: 'Vorheriger Monat',
    nextMonth: 'Nächster Monat',
    checkNextDay: 'Nächsten Tag prüfen →',
    morning: 'Vormittag',
    afternoon: 'Nachmittag',
    evening: 'Abend',
    recommended: 'Empfohlen',
    availableCount: 'freie Termine',
    noSlotsForDuration: 'Für diese Mission gibt es am gewählten Datum keine freien Zeiten.',
    zeroSlotsToday: '0 Plätze heute',
    tryMission: (name, minutes) => `Zu ${name} wechseln (${minutes} Min.)`,
    guestsIncluded: (seats) => (seats <= 1 ? '1 Begleitperson im Cockpit inklusive' : `Bis zu ${seats} Begleitpersonen inklusive`),
    captainIncluded: '1-zu-1-Airline-Kapitän als Instruktor',
    missionLockedLabel: 'Ausgewählte Mission',
    changeFlightLength: 'Flugdauer ändern',
    hideFlightLengths: 'Flugzeiten ausblenden',
    addMoreUpgradesCta: '+ Cold & Dark, IFR-Wetter oder Gast hinzufügen (120-Min.-Aktion)',
    includedInTier: (minutes) => `In ${minutes} Min. enthalten`,
    saveBadge: (s) => `${s} sparen`,
    minutesShort: (minutes) => `${minutes} Min.`,
    dayNamesShort: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    monthNames: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  },
};
