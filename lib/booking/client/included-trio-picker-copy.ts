import type { Language } from '@/lib/i18n/languages';

export interface IncludedTrioPickerCopy {
  badge: string;
  title: string;
  subtitle: string;
  browseCta: string;
  hideCta: string;
  selectedPrefix: string;
  clearSelection: string;
  includedTag: string;
  requires90Tag: string;
  requires90Hint: string;
  captainConfirmNote: string;
  loadError: string;
}

export interface HydratedIncludedTrioPickerCopy
  extends Omit<IncludedTrioPickerCopy, 'subtitle' | 'browseCta' | 'requires90Hint'> {
  subtitle: (available: number) => string;
  browseCta: (count: number) => string;
  requires90Hint: (count: number) => string;
}

/**
 * 7-locale copy for the Included World Trio picker inside `/book` Step 2.
 * Consumed solely by `lib/i18n/booking-scheduler-namespace.ts` at i18n bundle generation time.
 */
export const INCLUDED_TRIO_PICKER_COPY: Readonly<Record<Language, IncludedTrioPickerCopy>> = {
  he: {
    badge: 'כלול בטיסה • ₪0 תוספת',
    title: 'בחירת שלישיית שדות עולמית כלולה',
    subtitle: 'בחרו מסלול מיוחד מתוך {available} השלישיות הזמינות למשך הטיסה שלכם — כולל נמלי חלל, שמיים סגורים, פלאי עולם ומפות IFR — ללא תוספת תשלום.',
    browseCta: 'לעיון בכל {count} השלישיות הכלולות (8 ב-60 דק׳ · 21 ב-90 דק׳)',
    hideCta: 'הסתרת רשימת השלישיות',
    selectedPrefix: 'נבחר:',
    clearSelection: 'הסרת בחירה',
    includedTag: 'כלול (₪0)',
    requires90Tag: 'זמין מ-90 דק׳',
    requires90Hint: 'בטיסת 60 דק׳ ניתן לבחור מתוך 8 שלישיות; בחירה ב-90 דק׳ (או הוספת שדרוג) פותחת את כל {count} השלישיות.',
    captainConfirmNote: 'הבקשה נשמרת עם ההזמנה ומאושרת מול הטייס המדריך לפני הטיסה.',
    loadError: 'לא הצלחנו לטעון את רשימת השלישיות כרגע. בדקו את החיבור ונסו שוב.',
  },
  en: {
    badge: 'INCLUDED IN FLIGHT • ₪0 EXTRA',
    title: 'Choose an Included World Trio',
    subtitle: 'Pick any of {available} routes ready for your flight length — including Spaceports, Forbidden Skies, Seven Wonders, and IFR charts — at no extra charge.',
    browseCta: 'Browse all {count} included (8 in 60m · 21 in 90m)',
    hideCta: 'Hide included trios',
    selectedPrefix: 'Selected:',
    clearSelection: 'Clear route',
    includedTag: 'Included (₪0)',
    requires90Tag: '90m+ flight',
    requires90Hint: '60-minute flights include 8 trios; a 90-minute session (or any mission upgrade) unlocks all {count} routes.',
    captainConfirmNote: 'Saved with your booking for pilot instructor confirmation before your visit.',
    loadError: 'We could not load the route list right now. Check your connection and try again.',
  },
  ru: {
    badge: 'ВХОДИТ В ПОЛЁТ • БЕЗ ДОПЛАТЫ',
    title: 'Выберите маршрут «Три аэропорта»',
    subtitle: 'Для вашей программы открыты авторские маршруты (доступно: {available}) — космодромы, закрытое небо, чудеса света и схемы IFR. Доплата не требуется.',
    browseCta: 'Показать все маршруты ({count}) — 8 в 60 мин · 21 в 90 мин',
    hideCta: 'Свернуть список',
    selectedPrefix: 'Выбран маршрут:',
    clearSelection: 'Сбросить выбор',
    includedTag: 'Включено (₪0)',
    requires90Tag: 'От 90 мин',
    requires90Hint: 'В полёт на 60 мин входят 8 маршрутов; от 90 мин (или с любой опцией кабины) открываются все маршруты ({count}).',
    captainConfirmNote: 'Маршрут сохраняется в заявке — пилот-инструктор подтвердит его до вашей встречи.',
    loadError: 'Не удалось загрузить список маршрутов. Проверьте соединение и попробуйте снова.',
  },
  fr: {
    badge: 'INCLUS DANS LE VOL • 0 ₪ EXTRA',
    title: 'Choisir un Trio Mondial inclus',
    subtitle: 'Sélectionnez l’une des {available} routes disponibles pour votre durée de vol — spatioports, ciels interdits, merveilles du monde et cartes IFR — sans supplément.',
    browseCta: 'Voir les {count} Trios inclus',
    hideCta: 'Masquer les trios inclus',
    selectedPrefix: 'Sélectionné :',
    clearSelection: 'Effacer la route',
    includedTag: 'Inclus (0 ₪)',
    requires90Tag: 'Vol 90 min+',
    requires90Hint: 'Le vol de 60 min inclut 8 routes ; une séance de 90 min (ou une option) débloque les {count} routes.',
    captainConfirmNote: 'Enregistré avec votre réservation pour confirmation par votre pilote instructeur.',
    loadError: 'Impossible de charger la liste des routes pour le moment. Vérifiez votre connexion et réessayez.',
  },
  ar: {
    badge: 'مشمول في الرحلة • ₪0 إضافية',
    title: 'اختاروا ثلاثية عالمية مشمولة',
    subtitle: 'اختاروا أي مسار من بين {available} مسارات جاهزة لمدة رحلتكم — بما في ذلك موانئ الفضاء والأجواء المحظورة وعجائب الدنيا وخرائط IFR — دون رسوم إضافية.',
    browseCta: 'استعراض جميع الثلاثيات المشمولة ({count})',
    hideCta: 'إخفاء القائمة',
    selectedPrefix: 'المختار:',
    clearSelection: 'إزالة المسار',
    includedTag: 'مشمول (₪0)',
    requires90Tag: 'رحلة 90 د+',
    requires90Hint: 'تشمل رحلة 60 دقيقة 8 مسارات؛ وتفتح جلسة 90 دقيقة (أو أي ترقية) جميع المسارات الـ {count}.',
    captainConfirmNote: 'يُحفظ الطلب مع الحجز ويؤكده الطيار المدرب قبل زيارتكم.',
    loadError: 'تعذر تحميل قائمة المسارات حالياً. تحقق من اتصالك وحاول مرة أخرى.',
  },
  es: {
    badge: 'INCLUIDO EN EL VUELO • ₪0 EXTRA',
    title: 'Elige un Trío Mundial Incluido',
    subtitle: 'Escoge cualquiera de las {available} rutas disponibles para tu duración de vuelo — puertos espaciales, cielos prohibidos, maravillas y cartas IFR — sin coste adicional.',
    browseCta: 'Ver los {count} Tríos incluidos',
    hideCta: 'Ocultar tríos incluidos',
    selectedPrefix: 'Seleccionado:',
    clearSelection: 'Quitar ruta',
    includedTag: 'Incluido (₪0)',
    requires90Tag: 'Vuelo 90 min+',
    requires90Hint: 'El vuelo de 60 min incluye 8 rutas; una sesión de 90 min (o una mejora) desbloquea las {count} rutas.',
    captainConfirmNote: 'Guardado en tu reserva para confirmación del piloto instructor antes de tu visita.',
    loadError: 'No pudimos cargar la lista de rutas en este momento. Revisa tu conexión e inténtalo de nuevo.',
  },
  de: {
    badge: 'IM FLUG ENTHALTEN • 0 ₪ EXTRA',
    title: 'Inklusives Welt-Trio wählen',
    subtitle: 'Wählen Sie eine von {available} kuratierten Routen für Ihre Flugdauer – Weltraumbahnhöfe, verbotener Himmel, Weltwunder und IFR-Karten – ohne Aufpreis.',
    browseCta: 'Alle {count} inklusiven Trios anzeigen',
    hideCta: 'Inklusive Trios ausblenden',
    selectedPrefix: 'Ausgewählt:',
    clearSelection: 'Route entfernen',
    includedTag: 'Inklusive (0 ₪)',
    requires90Tag: 'Ab 90 Min.',
    requires90Hint: 'Im 60-Min.-Flug sind 8 Routen enthalten; ab 90 Min. (oder mit Upgrade) stehen alle {count} Routen offen.',
    captainConfirmNote: 'Wird mit der Buchung gespeichert und vor Ihrem Besuch vom Fluglehrer bestätigt.',
    loadError: 'Die Routenliste konnte gerade nicht geladen werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
  },
};
