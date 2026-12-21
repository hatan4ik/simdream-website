import type { LocalizedRecord } from './translations';

export interface WixSubscriptionBookingCopy {
  eyebrow: string;
  title: string;
  description: string;
  checkoutLabel: string;
  memberRequired: string;
  noEligiblePlan: string;
  unavailable: string;
  checkoutFailed: string;
}

export const WIX_SUBSCRIPTION_BOOKING_COPY: LocalizedRecord<WixSubscriptionBookingCopy> = {
  en: {
    eyebrow: 'FLIGHT TRACK REDEMPTION',
    title: 'This flight is covered by your active Flight Track.',
    description: 'Choose a live slot and continue to online booking. We verify your member account and redeem one included session; add-ons and vouchers are not part of this redemption.',
    checkoutLabel: 'Redeem Flight Track session',
    memberRequired: 'Sign in to the member account that owns this Flight Track before redeeming a flight.',
    noEligiblePlan: 'No active Flight Track covers this flight duration. Return to your Flight Track deck and choose an included session.',
    unavailable: 'That departure is no longer available. Choose another live slot.',
    checkoutFailed: 'We could not open online booking. Please try again.',
  },
  he: {
    eyebrow: 'מימוש מסלול טיסה',
    title: 'הטיסה הזו כלולה במסלול הטיסה הפעיל שלכם.',
    description: 'בחרו מועד פנוי והמשיכו להזמנה המקוונת. המערכת מאמתת את חשבון החבר ומממשת טיסה כלולה אחת; תוספות ושוברים אינם חלק מהמימוש הזה.',
    checkoutLabel: 'מימוש טיסה מהמסלול',
    memberRequired: 'התחברו לחשבון החבר שבו נמצא מסלול הטיסה לפני מימוש הטיסה.',
    noEligiblePlan: 'אין מסלול טיסה פעיל הכולל משך טיסה זה. חזרו ללוח מסלולי הטיסה ובחרו טיסה הכלולה במסלול.',
    unavailable: 'המועד הזה כבר אינו פנוי. בחרו מועד פנוי אחר.',
    checkoutFailed: 'לא ניתן היה לפתוח את מערכת ההזמנות. נסו שוב.',
  },
  ru: {
    eyebrow: 'ИСПОЛЬЗОВАНИЕ АБОНЕМЕНТА НА ПОЛЁТЫ',
    title: 'Этот полёт входит в ваш активный абонемент на полёты.',
    description: 'Выберите свободное время и перейдите к онлайн-бронированию. Система проверит ваш аккаунт участника и спишет один включённый сеанс; дополнительные опции и сертификаты в этом формате не применяются.',
    checkoutLabel: 'Использовать полёт из абонемента',
    memberRequired: 'Войдите в аккаунт участника, которому принадлежит этот абонемент на полёты, прежде чем бронировать сеанс.',
    noEligiblePlan: 'Нет активного абонемента для такой длительности полёта. Вернитесь в раздел абонементов и выберите включённый сеанс.',
    unavailable: 'Это время уже недоступно. Выберите другое свободное время.',
    checkoutFailed: 'Не удалось открыть онлайн-бронирование. Попробуйте ещё раз.',
  },
  fr: {
    eyebrow: 'UTILISATION DU PARCOURS DE VOL',
    title: 'Ce vol est couvert par votre parcours de vol actif.',
    description: 'Choisissez un créneau disponible et poursuivez vers la réservation en ligne. Nous vérifions votre compte membre et utilisons une séance incluse ; les options et bons ne font pas partie de cette utilisation.',
    checkoutLabel: 'Utiliser une séance du parcours',
    memberRequired: 'Connectez-vous au compte membre qui possède ce parcours de vol avant d’utiliser une séance.',
    noEligiblePlan: 'Aucun parcours de vol actif ne couvre cette durée de vol. Retournez à votre espace parcours et choisissez une séance incluse.',
    unavailable: 'Ce créneau n’est plus disponible. Choisissez un autre créneau.',
    checkoutFailed: 'Impossible d’ouvrir la réservation en ligne. Veuillez réessayer.',
  },
  ar: {
    eyebrow: 'استخدام مسار الطيران',
    title: 'هذه الرحلة مشمولة في مسار الطيران النشط لديكم.',
    description: 'اختاروا موعدًا متاحًا وتابعوا إلى الحجز الإلكتروني. يتحقق النظام من حساب العضو ويستخدم جلسة مشمولة واحدة؛ الإضافات والقسائم ليست جزءًا من هذا الاستخدام.',
    checkoutLabel: 'استخدام جلسة من مسار الطيران',
    memberRequired: 'سجّلوا الدخول إلى حساب العضو الذي يملك مسار الطيران هذا قبل استخدام الرحلة.',
    noEligiblePlan: 'لا يوجد مسار طيران نشط يغطي مدة هذه الرحلة. عودوا إلى لوحة مسار الطيران واختاروا جلسة مشمولة.',
    unavailable: 'هذا الموعد لم يعد متاحًا. اختاروا موعدًا متاحًا آخر.',
    checkoutFailed: 'تعذر فتح الحجز الإلكتروني. يرجى المحاولة مرة أخرى.',
  },
  es: {
    eyebrow: 'CANJE DE PROGRAMA DE VUELO',
    title: 'Este vuelo está cubierto por tu programa de vuelo activo.',
    description:
      'Elige un horario disponible y continúa a la reserva en línea. Verificamos tu cuenta de miembro y descontamos una sesión incluida; los extras y los bonos no forman parte de este canje.',
    checkoutLabel: 'Canjear sesión del programa de vuelo',
    memberRequired: 'Inicia sesión en la cuenta de miembro propietaria de este programa de vuelo antes de canjear una sesión.',
    noEligiblePlan:
      'Ningún programa de vuelo activo cubre esta duración de vuelo. Vuelve a tu panel de programas y elige una sesión incluida.',
    unavailable: 'Ese horario de salida ya no está disponible. Elige otro horario libre.',
    checkoutFailed: 'No pudimos abrir la reserva en línea. Inténtalo de nuevo.',
  },
  de: {
    eyebrow: 'FLUGPROGRAMM EINLÖSEN',
    title: 'Dieser Flug ist durch Ihr aktives Flugprogramm abgedeckt.',
    description:
      'Wählen Sie ein freies Zeitfenster und fahren Sie mit der Online-Buchung fort. Wir prüfen Ihr Mitgliedskonto und lösen eine enthaltene Session ein; Extras und Gutscheine sind nicht Teil dieser Einlösung.',
    checkoutLabel: 'Session aus Flugprogramm einlösen',
    memberRequired:
      'Melden Sie sich zuerst bei dem Mitgliedskonto an, dem dieses Flugprogramm gehört.',
    noEligiblePlan:
      'Kein aktives Flugprogramm deckt diese Flugdauer ab. Kehren Sie zu Ihrer Flugprogramm-Übersicht zurück und wählen Sie eine enthaltene Session.',
    unavailable: 'Dieser Termin ist nicht mehr verfügbar. Wählen Sie ein anderes freies Zeitfenster.',
    checkoutFailed: 'Die Online-Buchung konnte nicht geöffnet werden. Bitte versuchen Sie es erneut.',
  },
};
