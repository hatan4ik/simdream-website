import type { Language } from '@/lib/i18n/languages';

export interface TrackCheckoutUiCopy {
  modalTitle: string;
  modalSubtitle: string;
  closeLabel: string;
  perSessionPrefix: string;
  cancelBtn: string;
  continueToPayment: string;
  redirecting: string;
  consumerModalNotice: string;
  scopeBadge: string;
  scopeTitle: string;
  scopeBody: string;
  scopeProCta: string;
}

export const TRACK_CHECKOUT_UI_COPY: Readonly<Record<Language, TrackCheckoutUiCopy>> = {
  he: {
    modalTitle: 'אישור המסלול ומעבר לתשלום מאובטח',
    modalSubtitle: 'בדקו את פרטי המסלול ואשרו את התנאים לפני המעבר לעמוד התשלום.',
    closeLabel: 'סגירת חלון האישור',
    perSessionPrefix: 'לסשן',
    cancelBtn: 'ביטול',
    continueToPayment: 'המשך לתשלום מאובטח',
    redirecting: 'מעביר לתשלום...',
    consumerModalNotice:
      'מסלול חווייתי לחובבי תעופה בלבד — אינו תקף להכנה למבדקי חברות תעופה (PRO) או להבאת מדריך אישי למושב הימני (השלמת הפרש PRO תחול בהגעה).',
    scopeBadge: 'מסלולי חוויה והתקדמות (לא PRO)',
    scopeTitle: 'מיועד לחובבי תעופה ולקהל הרחב — לא להכנה למיוני חברות תעופה',
    scopeBody:
      'מסלולי הטיסה כאן מיועדים לאימון חווייתי ומודרך עם טייס מדריך SimDream בלבד, ואינם תקפים להכנה למבדקי סימולטור (אל על, ארקיע, ישראייר, Ryanair, Wizz Air), פרופילי צ׳קרייד או כניסת מדריך אישי למושב הימני. בקשה לתכנית PRO בהגעה כרוכה בהשלמת הפרש המחיר לסשן (תקנון פרק 10).',
    scopeProCta: 'מתכוננים למבדק בחברת תעופה? למסלולי PRO',
  },
  en: {
    modalTitle: 'Confirm Your Track & Continue to Payment',
    modalSubtitle: 'Review your selected flight track and confirm the terms before proceeding to secure payment.',
    closeLabel: 'Close confirmation dialog',
    perSessionPrefix: 'per session',
    cancelBtn: 'Cancel',
    continueToPayment: 'Continue to Secure Payment',
    redirecting: 'Redirecting to payment...',
    consumerModalNotice:
      'Recreational / enthusiast flight track only — not valid for airline interview prep (PRO) or external right-seat instructors (switching to a PRO session on arrival requires paying the per-session PRO price difference).',
    scopeBadge: 'RECREATIONAL TRACKS (NON-PRO)',
    scopeTitle: 'Built for aviation enthusiasts — not valid for airline screening prep',
    scopeBody:
      'Consumer Flight Tracks cover guided recreational coaching with a SimDream captain only. They do not cover airline assessment profiles (El Al, Arkia, Israir, Ryanair, Wizz Air), Raw Data assessment grading, or external instructor right-seat access. Requesting PRO assessment training on arrival requires paying the per-session PRO price difference (Terms Clauses 7.11 & 8.7).',
    scopeProCta: 'Preparing for an airline assessment? View PRO Tracks',
  },
  ru: {
    modalTitle: 'Подтверждение абонемента и переход к оплате',
    modalSubtitle: 'Проверьте выбранный абонемент и подтвердите условия перед переходом к безопасной оплате.',
    closeLabel: 'Закрыть окно подтверждения',
    perSessionPrefix: 'за сессию',
    cancelBtn: 'Отмена',
    continueToPayment: 'Перейти к безопасной оплате',
    redirecting: 'Переход к оплате...',
    consumerModalNotice:
      'Абонемент для любительских полётов — не распространяется на подготовку к отбору в авиакомпании (PRO) и занятия со сторонним инструктором в правом кресле (при переходе на программу PRO на месте оплачивается разница в цене за сессию).',
    scopeBadge: 'ЛЮБИТЕЛЬСКИЕ АБОНЕМЕНТЫ (НЕ PRO)',
    scopeTitle: 'Для любителей авиации — не предназначены для отбора в авиакомпании',
    scopeBody:
      'Любительские абонементы рассчитаны исключительно на ознакомительные и тренировочные полёты с пилотом-инструктором SimDream. Они не включают профили отбора в авиакомпании (El Al, Arkia, Israir, Ryanair, Wizz Air), экзаменационную оценку по Raw Data и работу внешнего инструктора в правом кресле. Переход на программу PRO на месте требует доплаты разницы за сессию (Правила, пп. 7.11 и 8.7).',
    scopeProCta: 'Готовитесь к отбору в авиакомпанию? Перейти к программам PRO',
  },
  fr: {
    modalTitle: 'Confirmez votre parcours et passez au paiement',
    modalSubtitle: 'Vérifiez le parcours choisi et acceptez les conditions avant d’accéder au paiement sécurisé.',
    closeLabel: 'Fermer la fenêtre de confirmation',
    perSessionPrefix: 'par séance',
    cancelBtn: 'Annuler',
    continueToPayment: 'Continuer vers le paiement sécurisé',
    redirecting: 'Redirection vers le paiement...',
    consumerModalNotice:
      'Parcours loisir uniquement — non valable pour la préparation aux sélections compagnie (PRO) ni avec un instructeur externe (la différence tarifaire PRO s’applique sur place).',
    scopeBadge: 'PARCOURS LOISIR (HORS PRO)',
    scopeTitle: 'Conçus pour les passionnés — non valables pour les sélections compagnie',
    scopeBody:
      'Les parcours loisir couvrent un accompagnement guidé avec un pilote instructeur breveté SimDream uniquement. Ils ne couvrent pas les profils de sélection compagnie (El Al, Arkia, Israir, Ryanair, Wizz Air), les évaluations Raw Data ni l’accès siège droit d’un instructeur externe. Toute demande de programme PRO sur place entraîne le règlement de la différence PRO (Conditions, ch. 10).',
    scopeProCta: 'Préparation sélection compagnie ? Voir les parcours PRO',
  },
  ar: {
    modalTitle: 'تأكيد المسار والمتابعة إلى الدفع الآمن',
    modalSubtitle: 'راجعوا تفاصيل المسار المختار ووافقوا على الشروط قبل الانتقال إلى صفحة الدفع.',
    closeLabel: 'إغلاق نافذة التأكيد',
    perSessionPrefix: 'للجلسة',
    cancelBtn: 'إلغاء',
    continueToPayment: 'المتابعة إلى الدفع الآمن',
    redirecting: 'جارٍ التحويل للدفع...',
    consumerModalNotice:
      'مسار ترفيهي لهواة الطيران فقط — غير صالح للتحضير لمقابلات شركات الطيران (PRO) أو اصطحاب مدرب خارجي في المقعد الأيمن (يُطبَّق فرق سعر PRO عند الوصول).',
    scopeBadge: 'مسارات ترفيهية (ليست PRO)',
    scopeTitle: 'مخصصة لهواة الطيران — غير صالحة لاختبارات القبول في شركات الطيران',
    scopeBody:
      'تغطي مسارات الطيران الترفيهية التدريب الموجَّه مع كابتن SimDream فقط، ولا تشمل ملفات تقييم شركات الطيران (El Al, Arkia, Israir, Ryanair, Wizz Air) أو اختبارات Raw Data أو دخول مدرب خارجي إلى المقعد الأيمن. يتطلب طلب منهج PRO عند الوصول سداد فرق السعر لكل جلسة (الشروط، الفصل 10).',
    scopeProCta: 'تستعدون لاختبار شركة طيران؟ انتقلوا إلى مسارات PRO',
  },
  es: {
    modalTitle: 'Confirma tu programa y continúa al pago',
    modalSubtitle: 'Revisa el programa elegido y acepta las condiciones antes de pasar al pago seguro.',
    closeLabel: 'Cerrar ventana de confirmación',
    perSessionPrefix: 'por sesión',
    cancelBtn: 'Cancelar',
    continueToPayment: 'Continuar al pago seguro',
    redirecting: 'Redirigiendo al pago...',
    consumerModalNotice:
      'Solo programa recreativo para entusiastas — no válido para preparación de entrevistas de aerolínea (PRO) ni instructor externo en asiento derecho (se aplica la diferencia PRO al llegar).',
    scopeBadge: 'PROGRAMAS RECREATIVOS (NO PRO)',
    scopeTitle: 'Para entusiastas de la aviación — no válidos para pruebas de aerolínea',
    scopeBody:
      'Los programas de vuelo recreativos cubren instrucción guiada con un piloto con licencia de SimDream únicamente. No incluyen perfiles de selección de aerolíneas (El Al, Arkia, Israir, Ryanair, Wizz Air), evaluaciones Raw Data ni acceso de instructor externo al asiento derecho. Solicitar temario PRO al llegar requiere abonar la diferencia de tarifa PRO por sesión (Condiciones, cap. 10).',
    scopeProCta: '¿Preparas una prueba de aerolínea? Ver programas PRO',
  },
  de: {
    modalTitle: 'Programm bestätigen & sicher bezahlen',
    modalSubtitle: 'Prüfen Sie Ihr gewähltes Flugprogramm und bestätigen Sie die Bedingungen vor der Zahlung.',
    closeLabel: 'Bestätigungsdialog schließen',
    perSessionPrefix: 'pro Session',
    cancelBtn: 'Abbrechen',
    continueToPayment: 'Weiter zur sicheren Zahlung',
    redirecting: 'Weiterleitung zur Zahlung...',
    consumerModalNotice:
      'Nur Freizeit-/Enthusiasten-Programm — nicht gültig für Airline-Assessment-Vorbereitung (PRO) oder externe Fluglehrer auf dem rechten Sitz (PRO-Aufpreis gilt vor Ort).',
    scopeBadge: 'FREIZEIT-PROGRAMME (NICHT PRO)',
    scopeTitle: 'Für Luftfahrt-Enthusiasten — nicht für Airline-Auswahlverfahren',
    scopeBody:
      'Die regulären Flugprogramme umfassen ausschließlich geführtes Coaching mit einem SimDream-Kapitän. Sie gelten nicht für Airline-Screening-Profile (El Al, Arkia, Israir, Ryanair, Wizz Air), Raw-Data-Checkrides oder externe Fluglehrer auf dem rechten Sitz. Bei Wunsch nach PRO-Inhalten vor Ort fällt die PRO-Preisdifferenz pro Session an (AGB Kap. 10).',
    scopeProCta: 'Airline-Assessment geplant? Zu den PRO-Programmen',
  },
};
