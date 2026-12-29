import type { LocalizedRecord } from '@/lib/i18n/translations';

export interface StorefrontCalendarCopy {
  departureTitle: string;
  departureSubtitle: string;
  viewWeek: string;
  viewMonth: string;
  previousMonth: string;
  nextMonth: string;
  departureSlots: (date: string) => string;
  selectedWindow: string;
  maxAvailable: (minutes: number) => string;
  checkNextDay: string;
  noSlots: (packageTitle: string, date: string) => string;
  noSlotsHint: string;
  tryFlight: (minutes: number, price: string) => string;
  morning: string;
  afternoon: string;
  evening: string;
  upToFit: (minutes: number) => string;
  packagesAvailable: (date: string) => string;
  openSlotsCount: (count: number) => string;
  jumpToTimes: string;
  jumpToCheckout: string;
  customizeFlight: string;
  chooseTrainingDuration: string;
  reviewFlightDetails: string;
  basePackagePrice: string;
  selectPackageTitle: string;
  edition: string;
  minutes: (minutes: number) => string;
  noSlotsToday: string;
  slotsOpenToday: (count: number) => string;
  selected: string;
  select: string;
}

export interface StorefrontAddonCopy {
  selectedPlanEyebrow: string;
  selectedPlanTitle: string;
  selectedPlanSubtitle: string;
  selected: string;
  remove: string;
  removeFromSelectedPlan: (addonName: string) => string;
  noiseFreeTrainingTitle: string;
  noiseFreeTrainingDesc: string;
  noiseFreeFearTitle: string;
  noiseFreeFearDesc: string;
  noiseFreeDirectTitle: string;
  noiseFreeDirectDesc: string;
  bundlesEyebrow: string;
  bundlesTitle: string;
  bundlesHint: string;
  customizeTitle: string;
  filterAll: string;
  filterWorldBundles: string;
  filterCockpitOps: string;
  filterGuestExtras: string;
  cbtOptionalBadge: string;
  cbtAddLabel: string;
  cbtSelectedLabel: string;
}

function formatEnOpenSlots(count: number): string {
  return count === 1 ? '1 slot open' : `${count} slots open`;
}

function formatHeOpenSlots(count: number): string {
  return count === 1 ? 'משבצת אחת פנויה' : `${count} משבצות פנויות`;
}

function formatRuOpenSlots(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} свободное окно`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} свободных окна`;
  return `${count} свободных окон`;
}

function formatFrOpenSlots(count: number): string {
  return count === 1 ? '1 créneau libre' : `${count} créneaux libres`;
}

function formatArOpenSlots(count: number): string {
  if (count === 1) return 'موعد واحد متاح';
  if (count === 2) return 'موعدان متاحان';
  const mod100 = count % 100;
  if (count === 0 || (mod100 >= 3 && mod100 <= 10)) return `${count} مواعيد متاحة`;
  if (mod100 >= 11 && mod100 <= 99) return `${count} موعداً متاحاً`;
  return `${count} موعد متاح`;
}

function formatEsOpenSlots(count: number): string {
  return count === 1 ? '1 horario disponible' : `${count} horarios disponibles`;
}

function formatDeOpenSlots(count: number): string {
  return count === 1 ? '1 freier Slot' : `${count} freie Slots`;
}

export const STOREFRONT_CALENDAR_COPY: LocalizedRecord<StorefrontCalendarCopy> = {
  en: {
    departureTitle: 'Select Departure Date & Time',
    departureSubtitle: 'Real-time cockpit availability • Choose a date and departure time',
    viewWeek: 'Week', viewMonth: 'Month', previousMonth: 'Previous month', nextMonth: 'Next month',
    departureSlots: (date) => `Departure Times for ${date}:`,
    selectedWindow: 'Selected Time:',
    maxAvailable: (minutes) => `Max ${minutes}m available`,
    checkNextDay: 'Check Next Day →',
    noSlots: (packageTitle, date) => `No open departure times for ${packageTitle} on ${date}`,
    noSlotsHint: 'All departure windows for this duration are currently booked or reserved. Choose another date or try an available duration today:',
    tryFlight: (minutes, price) => `Try ${minutes}m (${price})`,
    morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening',
    upToFit: (minutes) => `Fits up to ${minutes} min`,
    packagesAvailable: (date) => `Showing packages with available flight time on ${date}`,
    openSlotsCount: formatEnOpenSlots,
    jumpToTimes: 'Pick Time ↓', jumpToCheckout: 'Continue to Checkout ↓', customizeFlight: 'Packages & Add-ons ↓',
    chooseTrainingDuration: 'Choose Training Duration ↓', reviewFlightDetails: 'Review Flight Details ↓',
    basePackagePrice: 'Base package price', selectPackageTitle: 'Choose your flight package and duration',
    edition: 'Selected duration', minutes: (minutes) => `${minutes} min`,
    noSlotsToday: 'No times on this date', slotsOpenToday: formatEnOpenSlots,
    selected: 'Selected', select: 'Choose',
  },
  he: {
    departureTitle: 'בחירת תאריך המראה ומשבצת מסלול',
    departureSubtitle: 'זמינות תא טייס בזמן אמת • בחרו תאריך ושעת המראה',
    viewWeek: 'שבוע', viewMonth: 'חודש', previousMonth: 'החודש הקודם', nextMonth: 'החודש הבא',
    departureSlots: (date) => `משבצות המראה עבור ${date}:`,
    selectedWindow: 'חלון שנבחר:',
    maxAvailable: (minutes) => `עד ${minutes} דקות זמינות`,
    checkNextDay: 'בדיקת היום הבא ←',
    noSlots: (packageTitle, date) => `אין משבצות מסלול פנויות עבור ${packageTitle} בתאריך ${date}`,
    noSlotsHint: 'כל חלונות ההמראה למשך זה כבר תפוסים או שמורים. בחרו תאריך אחר או משך טיסה זמין להיום:',
    tryFlight: (minutes, price) => `נסו ${minutes} דקות (\u2066${price}\u2069)`,
    morning: 'בוקר', afternoon: 'צהריים', evening: 'ערב',
    upToFit: (minutes) => `מתאים לעד ${minutes} דקות`,
    packagesAvailable: (date) => `הצגת חבילות עם זמן מסלול זמין בתאריך ${date}`,
    openSlotsCount: formatHeOpenSlots,
    jumpToTimes: 'בחירת שעה ↓', jumpToCheckout: 'המשך לתשלום ↓', customizeFlight: 'חבילות ותוספות ↓',
    chooseTrainingDuration: 'בחירת משך אימון ↓', reviewFlightDetails: 'לפרטי הטיסה ↓',
    basePackagePrice: 'מחיר החבילה הבסיסית', selectPackageTitle: 'בחירת חבילת הטיסה ומשך הטיסה',
    edition: 'משך שנבחר', minutes: (minutes) => `${minutes} דק׳`,
    noSlotsToday: 'אין זמינות בתאריך זה', slotsOpenToday: formatHeOpenSlots,
    selected: 'נבחרה', select: 'לבחירה',
  },
  ru: {
    departureTitle: 'Выберите дату и время вылета',
    departureSubtitle: 'Живое расписание кабины • выберите дату и время вылета',
    viewWeek: 'Неделя', viewMonth: 'Месяц', previousMonth: 'Предыдущий месяц', nextMonth: 'Следующий месяц',
    departureSlots: (date) => `Свободное время вылета на ${date}:`,
    selectedWindow: 'Выбранное время:',
    maxAvailable: (minutes) => `Доступно до ${minutes} мин`,
    checkNextDay: 'Следующий день →',
    noSlots: (packageTitle, date) => `Нет свободного времени для «${packageTitle}» на ${date}`,
    noSlotsHint: 'Все окна вылета на эту длительность уже заняты. Выберите другой день или доступный сегодня формат:',
    tryFlight: (minutes, price) => `Выбрать ${minutes} мин (${price})`,
    morning: 'Утро', afternoon: 'День', evening: 'Вечер',
    upToFit: (minutes) => `Доступно до ${minutes} мин`,
    packagesAvailable: (date) => `Доступные программы на ${date}`,
    openSlotsCount: formatRuOpenSlots,
    jumpToTimes: 'Выбрать время ↓', jumpToCheckout: 'Перейти к оплате ↓', customizeFlight: 'Программы и опции ↓',
    chooseTrainingDuration: 'Выбрать блок подготовки ↓', reviewFlightDetails: 'Детали полёта ↓',
    basePackagePrice: 'Стоимость программы', selectPackageTitle: 'Выберите программу и длительность полёта',
    edition: 'Выбранная длительность', minutes: (minutes) => `${minutes} мин`,
    noSlotsToday: 'На эту дату нет окон', slotsOpenToday: formatRuOpenSlots,
    selected: 'Выбрано', select: 'Выбрать',
  },
  fr: {
    departureTitle: 'Choisir la date et le créneau de départ',
    departureSubtitle: 'Disponibilités du cockpit en temps réel • choisissez une date et une heure de départ',
    viewWeek: 'Semaine', viewMonth: 'Mois', previousMonth: 'Mois précédent', nextMonth: 'Mois suivant',
    departureSlots: (date) => `Créneaux de départ pour le ${date} :`,
    selectedWindow: 'Créneau sélectionné :',
    maxAvailable: (minutes) => `Jusqu’à ${minutes} min disponibles`,
    checkNextDay: 'Jour suivant →',
    noSlots: (packageTitle, date) => `Aucun créneau de piste disponible pour ${packageTitle} le ${date}`,
    noSlotsHint: 'Tous les créneaux de cette durée sont réservés. Choisissez une autre date ou une durée disponible aujourd’hui :',
    tryFlight: (minutes, price) => `Essayer ${minutes} min (${price})`,
    morning: 'Matin', afternoon: 'Après-midi', evening: 'Soir',
    upToFit: (minutes) => `Jusqu’à ${minutes} min possibles`,
    packagesAvailable: (date) => `Forfaits avec temps de piste disponible le ${date}`,
    openSlotsCount: formatFrOpenSlots,
    jumpToTimes: 'Choisir l’heure ↓', jumpToCheckout: 'Continuer vers le paiement ↓', customizeFlight: 'Forfaits et options ↓',
    chooseTrainingDuration: 'Choisir la durée de préparation ↓', reviewFlightDetails: 'Voir les détails du vol ↓',
    basePackagePrice: 'Prix de la formule de base', selectPackageTitle: 'Choisir votre formule et sa durée',
    edition: 'Durée sélectionnée', minutes: (minutes) => `${minutes} min`,
    noSlotsToday: 'Aucun créneau à cette date', slotsOpenToday: formatFrOpenSlots,
    selected: 'Sélectionné', select: 'Choisir',
  },
  ar: {
    departureTitle: 'اختر تاريخ وموعد الإقلاع',
    departureSubtitle: 'توفر قمرة القيادة في الوقت الفعلي • اختر التاريخ ووقت الإقلاع',
    viewWeek: 'أسبوع', viewMonth: 'الشهر', previousMonth: 'الشهر السابق', nextMonth: 'الشهر التالي',
    departureSlots: (date) => `مواعيد الإقلاع ليوم ${date}:`,
    selectedWindow: 'النافذة المختارة:',
    maxAvailable: (minutes) => `متاح حتى ${minutes} دقيقة`,
    checkNextDay: 'فحص اليوم التالي ←',
    noSlots: (packageTitle, date) => `لا توجد مواعيد مسار متاحة لـ ${packageTitle} في ${date}`,
    noSlotsHint: 'جميع نوافذ الإقلاع لهذه المدة محجوزة أو محجوزة مسبقاً. اختر تاريخاً آخر أو مدة متاحة اليوم:',
    tryFlight: (minutes, price) => `جرّب ${minutes} دقيقة (\u2066${price}\u2069)`,
    morning: 'صباح', afternoon: 'بعد الظهر', evening: 'مساء',
    upToFit: (minutes) => `يتسع حتى ${minutes} دقيقة`,
    packagesAvailable: (date) => `الباقات ذات وقت المسار المتاح في ${date}`,
    openSlotsCount: formatArOpenSlots,
    jumpToTimes: 'اختر الوقت ↓', jumpToCheckout: 'المتابعة للدفع ↓', customizeFlight: 'الباقات والإضافات ↓',
    chooseTrainingDuration: 'اختيار مدة التدريب ↓', reviewFlightDetails: 'مراجعة تفاصيل الرحلة ↓',
    basePackagePrice: 'سعر الباقة الأساسية', selectPackageTitle: 'اختر باقة الرحلة ومدتها',
    edition: 'المدة المختارة', minutes: (minutes) => `${minutes} دقيقة`,
    noSlotsToday: 'لا مواعيد في هذا التاريخ', slotsOpenToday: formatArOpenSlots,
    selected: 'تم الاختيار', select: 'اختيار',
  },
  es: {
    departureTitle: 'Selecciona fecha de salida y franja en pista',
    departureSubtitle: 'Disponibilidad de cabina en tiempo real • Elige fecha y hora de salida',
    viewWeek: 'Semana', viewMonth: 'Mes', previousMonth: 'Mes anterior', nextMonth: 'Mes siguiente',
    departureSlots: (date) => `Salidas disponibles para ${date}:`,
    selectedWindow: 'Franja seleccionada:',
    maxAvailable: (minutes) => `Máx. ${minutes} min disponibles`,
    checkNextDay: 'Ver día siguiente →',
    noSlots: (packageTitle, date) => `No hay franjas disponibles para ${packageTitle} el ${date}`,
    noSlotsHint: 'Todas las salidas de esta duración están reservadas. Elige otra fecha o prueba una duración disponible hoy:',
    tryFlight: (minutes, price) => `Probar ${minutes} min (${price})`,
    morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche',
    upToFit: (minutes) => `Caben hasta ${minutes} min`,
    packagesAvailable: (date) => `Paquetes con tiempo de cabina disponible el ${date}`,
    openSlotsCount: formatEsOpenSlots,
    jumpToTimes: 'Elegir hora ↓', jumpToCheckout: 'Continuar al pago ↓', customizeFlight: 'Paquetes y extras ↓',
    chooseTrainingDuration: 'Elegir duración del entrenamiento ↓', reviewFlightDetails: 'Revisar detalles del vuelo ↓',
    basePackagePrice: 'Precio del paquete base', selectPackageTitle: 'Elige tu paquete de vuelo y duración',
    edition: 'Duración seleccionada', minutes: (minutes) => `${minutes} min`,
    noSlotsToday: 'Sin horarios en esta fecha', slotsOpenToday: formatEsOpenSlots,
    selected: 'Seleccionado', select: 'Elegir',
  },
  de: {
    departureTitle: 'Abflugdatum & Zeitfenster wählen',
    departureSubtitle: 'Cockpit-Verfügbarkeit in Echtzeit • Wählen Sie Datum und Abflugzeit',
    viewWeek: 'Woche', viewMonth: 'Monat', previousMonth: 'Vorheriger Monat', nextMonth: 'Nächster Monat',
    departureSlots: (date) => `Abflugzeiten für ${date}:`,
    selectedWindow: 'Gewähltes Zeitfenster:',
    maxAvailable: (minutes) => `Max. ${minutes} Min. verfügbar`,
    checkNextDay: 'Nächsten Tag prüfen →',
    noSlots: (packageTitle, date) => `Keine freien Cockpit-Slots für ${packageTitle} am ${date}`,
    noSlotsHint: 'Alle Zeitfenster dieser Dauer sind aktuell gebucht oder reserviert. Wählen Sie ein anderes Datum oder eine heute verfügbare Flugdauer:',
    tryFlight: (minutes, price) => `${minutes} Min. testen (${price})`,
    morning: 'Vormittag', afternoon: 'Nachmittag', evening: 'Abend',
    upToFit: (minutes) => `Passend bis ${minutes} Min.`,
    packagesAvailable: (date) => `Pakete mit verfügbarer Cockpit-Zeit am ${date}`,
    openSlotsCount: formatDeOpenSlots,
    jumpToTimes: 'Zeit wählen ↓', jumpToCheckout: 'Weiter zur Kasse ↓', customizeFlight: 'Pakete & Extras ↓',
    chooseTrainingDuration: 'Trainingsdauer wählen ↓', reviewFlightDetails: 'Flugdetails prüfen ↓',
    basePackagePrice: 'Basis-Paketpreis', selectPackageTitle: 'Flugpaket und Dauer wählen',
    edition: 'Gewählte Dauer', minutes: (minutes) => `${minutes} Min.`,
    noSlotsToday: 'Keine Slots an diesem Tag', slotsOpenToday: formatDeOpenSlots,
    selected: 'Ausgewählt', select: 'Wählen',
  },
};

export const STOREFRONT_ADDON_COPY: LocalizedRecord<StorefrontAddonCopy> = {
  en: {
    selectedPlanEyebrow: 'Flight plan loaded',
    selectedPlanTitle: 'Selected cockpit modules',
    selectedPlanSubtitle: 'These are included in your flight and itemized again in your order summary.',
    selected: 'Selected', remove: 'Remove',
    removeFromSelectedPlan: (addonName) => `Remove ${addonName} from the selected flight plan`,
    noiseFreeTrainingTitle: 'Focused airline assessment scheduling',
    noiseFreeTrainingDesc: 'Your session is dedicated to airline assessment preparation (Raw Data, V1 Engine Cut, single-engine ILS, and QRH flows), without recreational add-ons.',
    noiseFreeFearTitle: 'Calm, private fear-of-flying scheduling',
    noiseFreeFearDesc: 'Your session is paced around calm, 1-on-1 coaching with a licensed pilot instructor (non-medical aviation coaching; clinical CBT applies only with the optional Licensed CBT Therapist Co-Lead). Recreational challenge add-ons are omitted to keep your booking calm and focused.',
    noiseFreeDirectTitle: 'Direct flight scheduling',
    noiseFreeDirectDesc: 'Direct flight reservation with dedicated cockpit time.',
    bundlesEyebrow: 'One-click flight bundles',
    bundlesTitle: 'Recommended flight bundles',
    bundlesHint: 'Adds modules and adjusts flight duration automatically',
    customizeTitle: 'Customize flight plan — World Trio routes & cockpit modules',
    filterAll: 'All', filterWorldBundles: 'World Trio routes', filterCockpitOps: 'Cockpit & weather', filterGuestExtras: 'Guest extras',
    cbtOptionalBadge: 'Optional CBT Co-Lead', cbtAddLabel: 'Add Licensed CBT Therapist', cbtSelectedLabel: 'Licensed CBT Therapist Included',
  },
  he: {
    selectedPlanEyebrow: 'תכנית הטיסה נטענה',
    selectedPlanTitle: 'מודולים שנבחרו לתא הטייס',
    selectedPlanSubtitle: 'אלה כלולים בטיסה שלכם ומופיעים שוב בפירוט ההזמנה לפני התשלום.',
    selected: 'נבחר', remove: 'הסרה',
    removeFromSelectedPlan: (addonName) => `הסרת ${addonName} מתכנית הטיסה שנבחרה`,
    noiseFreeTrainingTitle: 'תיאום ממוקד להכנה למבחני חברות תעופה',
    noiseFreeTrainingDesc: 'המשבצת מוקדשת במלואה להכנה למבחני חברות תעופה (טיסת Raw Data, תקלת מנוע ב-V1, גישת ILS במנוע אחד ונהלי QRH). תוספות חווייתיות הוסתרו.',
    noiseFreeFearTitle: 'תיאום רגוע ופרטי לקורס התגברות על פחד טיסה',
    noiseFreeFearDesc: 'המפגש מתנהל בקצב נוח ובליווי אישי של טייס ומדריך מנוסה (הדרכה תעופתית ואינו טיפול רפואי; ליווי CBT קליני ניתן רק בתוספת מטפל CBT מוסמך). תוספות חווייתיות הוסתרו כדי שההזמנה תישאר שקטה וממוקדת.',
    noiseFreeDirectTitle: 'תיאום טיסה ישיר',
    noiseFreeDirectDesc: 'הזמנת טיסה ישירה עם זמן תא טייס מוקדש.',
    bundlesEyebrow: 'שילובי טיסה בלחיצה אחת',
    bundlesTitle: 'שילובי משימות נבחרים',
    bundlesHint: 'מוסיף מודולים ומעדכן אוטומטית את משך המשבצת',
    customizeTitle: 'התאמת תכנית הטיסה — שלישיות יעדים ומודולי תא טייס',
    filterAll: 'הכול', filterWorldBundles: 'שלישיות יעדים', filterCockpitOps: 'תא טייס ומזג אוויר', filterGuestExtras: 'אורחים נוספים',
    cbtOptionalBadge: 'ליווי CBT אופציונלי', cbtAddLabel: 'הוספת מטפל CBT מוסמך', cbtSelectedLabel: 'כולל מטפל CBT מוסמך',
  },
  ru: {
    selectedPlanEyebrow: 'План полёта загружен',
    selectedPlanTitle: 'Выбранные модули кабины',
    selectedPlanSubtitle: 'Они уже добавлены в полёт и будут перечислены в сводке перед оплатой.',
    selected: 'Выбрано', remove: 'Убрать',
    removeFromSelectedPlan: (addonName) => `Убрать «${addonName}» из плана полёта`,
    noiseFreeTrainingTitle: 'Запись на подготовку PRO',
    noiseFreeTrainingDesc: 'Всё время в кабине посвящено подготовке к тренажёрному отбору (Raw Data, отказ двигателя на V1, заход по ILS на одном двигателе, процедуры QRH). Развлекательные опции отключены.',
    noiseFreeFearTitle: 'Индивидуальная запись: программа при аэрофобии',
    noiseFreeFearDesc: 'Занятие проходит в вашем ритме с лицензированным пилотом-инструктором авиалайнера (практическое авиационное сопровождение и постепенная экспозиция, не медицинская услуга; клиническая когнитивно-поведенческая терапия (КПТ) проводится только с опцией лицензированного специалиста по КПТ). Развлекательные опции скрыты, чтобы ничто не отвлекало.',
    noiseFreeDirectTitle: 'Прямое бронирование полёта',
    noiseFreeDirectDesc: 'Прямая запись с гарантированным временем в кабине.',
    bundlesEyebrow: 'Готовые комбинации',
    bundlesTitle: 'Рекомендуемые комбинации',
    bundlesHint: 'Добавляет модули и автоматически подбирает длительность полёта',
    customizeTitle: 'Соберите свой полёт — маршруты «Три аэропорта» и модули кабины',
    filterAll: 'Все', filterWorldBundles: '«Три аэропорта»', filterCockpitOps: 'Кабина и погода', filterGuestExtras: 'Для гостей',
    cbtOptionalBadge: 'Клиническая опция КПТ', cbtAddLabel: 'Добавить специалиста по КПТ', cbtSelectedLabel: 'Специалист по КПТ включён',
  },
  fr: {
    selectedPlanEyebrow: 'Plan de vol chargé',
    selectedPlanTitle: 'Modules de cockpit sélectionnés',
    selectedPlanSubtitle: 'Ils sont inclus dans votre vol et récapitulés dans le manifeste avant le paiement.',
    selected: 'Sélectionné', remove: 'Retirer',
    removeFromSelectedPlan: (addonName) => `Retirer ${addonName} du plan de vol sélectionné`,
    noiseFreeTrainingTitle: 'Planification dédiée à la préparation compagnie',
    noiseFreeTrainingDesc: 'Votre créneau est entièrement dédié à la préparation compagnie (Raw Data, panne moteur à V1, approche ILS monomoteur et procédures QRH). Les options de loisir sont masquées.',
    noiseFreeFearTitle: 'Planification calme et privée contre la peur de l’avion',
    noiseFreeFearDesc: 'Votre séance se déroule à votre rythme avec un pilote breveté (coaching aéronautique non médical ; la TCC clinique s’applique uniquement avec l’option thérapeute CBT diplômé). Les options de loisir sont masquées.',
    noiseFreeDirectTitle: 'Planification de vol directe',
    noiseFreeDirectDesc: 'Réservation directe avec temps de cockpit dédié.',
    bundlesEyebrow: 'Combinaisons en un clic',
    bundlesTitle: 'Combinaisons de vol recommandées',
    bundlesHint: 'Ajoute les modules et ajuste automatiquement la durée',
    customizeTitle: 'Personnaliser le plan de vol — trios d’aéroports et modules cockpit',
    filterAll: 'Tous', filterWorldBundles: 'Trios d’aéroports', filterCockpitOps: 'Cockpit et météo', filterGuestExtras: 'Invités',
    cbtOptionalBadge: 'Option thérapeute TCC / CBT', cbtAddLabel: 'Ajouter un thérapeute CBT diplômé', cbtSelectedLabel: 'Thérapeute CBT diplômé inclus',
  },
  ar: {
    selectedPlanEyebrow: 'تم تحميل خطة الرحلة',
    selectedPlanTitle: 'وحدات قمرة القيادة المختارة',
    selectedPlanSubtitle: 'هذه الوحدات مشمولة في رحلتك وتظهر مجدداً في ملخص الطلب قبل الدفع.',
    selected: 'تم الاختيار', remove: 'إزالة',
    removeFromSelectedPlan: (addonName) => `إزالة ${addonName} من خطة الرحلة المختارة`,
    noiseFreeTrainingTitle: 'جدولة مركّزة للتحضير لتقييم شركات الطيران',
    noiseFreeTrainingDesc: 'موعدك مخصّص بالكامل للتحضير لتقييم شركات الطيران (طيران Raw Data، عطل محرك عند V1، اقتراب ILS بمحرك واحد وإجراءات QRH). تم إخفاء الإضافات الترفيهية.',
    noiseFreeFearTitle: 'جدولة هادئة وخاصة لبرنامج التغلب على الخوف من الطيران',
    noiseFreeFearDesc: 'تُدار الجلسة بوتيرة هادئة بإشراف فردي من طيار مرخص (إرشاد طيران غير طبي؛ ويُقدّم العلاج السلوكي المعرفي السريري فقط مع خيار معالج CBT المرخّص). تم إخفاء الإضافات الترفيهية.',
    noiseFreeDirectTitle: 'جدولة رحلة مباشرة',
    noiseFreeDirectDesc: 'حجز رحلة مباشر مع وقت مخصّص في قمرة القيادة.',
    bundlesEyebrow: 'باقات رحلة بنقرة واحدة',
    bundlesTitle: 'باقات مهام مختارة',
    bundlesHint: 'يضيف الوحدات ويحدّث مدة الموعد تلقائياً',
    customizeTitle: 'تخصيص خطة الرحلة — مسارات ثلاثية ووحدات القمرة',
    filterAll: 'الكل', filterWorldBundles: 'مسارات ثلاثية', filterCockpitOps: 'القمرة والطقس', filterGuestExtras: 'مرافقون إضافيون',
    cbtOptionalBadge: 'مرافقة CBT اختيارية', cbtAddLabel: 'إضافة معالج CBT مرخّص', cbtSelectedLabel: 'يشمل معالج CBT مرخّصاً',
  },
  es: {
    selectedPlanEyebrow: 'Plan de vuelo cargado',
    selectedPlanTitle: 'Módulos de cabina seleccionados',
    selectedPlanSubtitle: 'Están incluidos en tu vuelo y se desglosan de nuevo en el resumen antes del pago.',
    selected: 'Seleccionado', remove: 'Quitar',
    removeFromSelectedPlan: (addonName) => `Quitar ${addonName} del plan de vuelo seleccionado`,
    noiseFreeTrainingTitle: 'Programación enfocada en evaluación de aerolínea',
    noiseFreeTrainingDesc: 'Tu franja está dedicada a la preparación de evaluación de aerolínea (Raw Data, fallo de motor en V1, ILS monomotor y procedimientos QRH). Los extras recreativos están ocultos.',
    noiseFreeFearTitle: 'Programación tranquila y privada para superar el miedo a volar',
    noiseFreeFearDesc: 'Tu sesión avanza a un ritmo sereno junto a un piloto instructor con licencia (coaching aeronáutico no médico; la CBT clínica se ofrece solo con la opción de terapeuta CBT titulado). Los extras recreativos están ocultos.',
    noiseFreeDirectTitle: 'Programación directa de vuelo',
    noiseFreeDirectDesc: 'Reserva directa con tiempo de cabina dedicado.',
    bundlesEyebrow: 'Paquetes en un clic',
    bundlesTitle: 'Combinaciones de vuelo seleccionadas',
    bundlesHint: 'Añade módulos y ajusta la duración automáticamente',
    customizeTitle: 'Personalizar plan de vuelo — tríos de aeropuertos y módulos de cabina',
    filterAll: 'Todos', filterWorldBundles: 'Tríos de aeropuertos', filterCockpitOps: 'Cabina y clima', filterGuestExtras: 'Acompañantes',
    cbtOptionalBadge: 'Opción terapeuta CBT', cbtAddLabel: 'Añadir terapeuta CBT titulado', cbtSelectedLabel: 'Terapeuta CBT titulado incluido',
  },
  de: {
    selectedPlanEyebrow: 'Flugplan geladen',
    selectedPlanTitle: 'Ausgewählte Cockpit-Module',
    selectedPlanSubtitle: 'Diese sind in Ihrem Flug enthalten und werden im Checkout-Manifest einzeln aufgeführt.',
    selected: 'Ausgewählt', remove: 'Entfernen',
    removeFromSelectedPlan: (addonName) => `${addonName} aus dem gewählten Flugplan entfernen`,
    noiseFreeTrainingTitle: 'Fokussierte Planung für Airline-Assessments',
    noiseFreeTrainingDesc: 'Ihr Zeitfenster ist vollständig auf die Airline-Assessment-Vorbereitung ausgerichtet (Raw Data, V1-Triebwerksausfall, Einmotoren-ILS und QRH-Verfahren). Freizeit-Extras sind ausgeblendet.',
    noiseFreeFearTitle: 'Ruhige, private Planung bei Flugangst',
    noiseFreeFearDesc: 'Ihre Sitzung verläuft in ruhigem Tempo im Einzelcoaching mit einem lizenzierter Pilot (keine medizinische Therapie; klinische CBT erfolgt nur mit dem optionalen approbierten CBT-Therapeuten). Freizeit-Extras sind ausgeblendet.',
    noiseFreeDirectTitle: 'Direkte Flugplanung',
    noiseFreeDirectDesc: 'Direkte Flugbuchung mit reservierter Cockpit-Zeit.',
    bundlesEyebrow: 'Flug-Kombinationen mit einem Klick',
    bundlesTitle: 'Kuratierte Flug-Kombinationen',
    bundlesHint: 'Fügt Module hinzu und passt die Flugdauer automatisch an',
    customizeTitle: 'Flugplan anpassen — Welt-Trio-Routen & Cockpit-Module',
    filterAll: 'Alle', filterWorldBundles: 'Welt-Trio-Routen', filterCockpitOps: 'Cockpit & Wetter', filterGuestExtras: 'Begleitpersonen',
    cbtOptionalBadge: 'Optionale CBT-Begleitung', cbtAddLabel: 'Approbierten CBT-Therapeuten hinzufügen', cbtSelectedLabel: 'CBT-Therapeut inklusive',
  },
};
