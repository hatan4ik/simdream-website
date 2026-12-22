import type { SupportedLanguage } from '@/lib/i18n/translations';

/**
 * Copy the checkout (and anything else that talks about the birthday discount) reuses, in all seven
 * languages. Numbers are placeholders filled from the constants, never typed in a sentence.
 * Emitted into the `booking-scheduler` per-locale JSON namespace so client/server bundles never
 * inline all 7 locales.
 */

export interface BirthdayCheckoutCopy {
  /** Link label that points to /offers#birthday. */
  linkLabel: string;
  /** Congratulations banner shown at checkout while the discount applies. */
  bannerTitle: string;
  bannerSameMonth: string;
  bannerGraceBefore: string;
  bannerGraceAfter: string;
  /** Price-summary line for the amount taken off. */
  discountLine: string;
  /** The "Pilot in Command Details" date-of-birth field. */
  fieldLabel: string;
  fieldHint: string;
  required: string;
  invalid: string;
  future: string;
  tooYoung: string;
  tooOld: string;
  /** The signed Wix proof could not be issued, so checkout must stop safely. */
  pricingUnavailable: string;
  /** A valid date that earns nothing on this flight date. */
  notEligible: string;
  /** Opt-out / coupon precedence controls for the birthday banner. */
  optOutLabel: string;
  optedOutNote: string;
  reenableLabel: string;
  suppressedByGiftCertNote: string;
}

export const BIRTHDAY_CHECKOUT_COPY: Record<SupportedLanguage, BirthdayCheckoutCopy> = {
  en: {
    linkLabel: 'How does the birthday discount work?',
    bannerTitle: 'Happy birthday, Captain.',
    bannerSameMonth: 'Your birthday month takes {percent}% off this flight. It is already applied below.',
    bannerGraceBefore: 'Your birthday was only days ago, so your {percent}% discount still applies. It is already applied below.',
    bannerGraceAfter: 'Your birthday is just around the corner, so your {percent}% discount applies to this flight. It is already applied below.',
    discountLine: 'Birthday discount ({percent}%)',
    fieldLabel: 'Pilot in Command date of birth',
    fieldHint: 'The person who will fly. Used to verify the 10+ minimum age and birthday eligibility; we store only the day and month.',
    required: 'Please enter the date of birth of the Pilot in Command.',
    invalid: 'Please enter a valid date of birth.',
    future: 'The date of birth cannot be in the future.',
    tooYoung: 'The Pilot in Command must be at least {minAge} years old on the flight date.',
    tooOld: 'Please check the year: this date of birth does not look right.',
    pricingUnavailable: 'Birthday pricing could not be verified. Please try again.',
    notEligible: 'No birthday discount applies to this flight date.',
    optOutLabel: 'Use a promo code or Flight Points instead',
    optedOutNote: 'Birthday discount is paused so you can apply a promo code or Crew Club Flight Points.',
    reenableLabel: 'Re-enable birthday discount',
    suppressedByGiftCertNote: 'Birthday discount is automatically paused while redeeming a Flight Gift Certificate (Digital Gift Cards can still be used with your birthday discount).',
  },
  he: {
    linkLabel: 'איך עובדת הנחת יום ההולדת?',
    bannerTitle: 'יום הולדת שמח, קברניט.',
    bannerSameMonth: 'חודש יום ההולדת שלך מזכה ב-{percent}% הנחה על הטיסה הזו. ההנחה כבר מופחתת בסיכום למטה.',
    bannerGraceBefore: 'יום ההולדת שלך היה לפני ימים ספורים, ולכן ההנחה של {percent}% עדיין בתוקף. היא כבר מופחתת בסיכום למטה.',
    bannerGraceAfter: 'יום ההולדת שלך ממש בפתח, ולכן {percent}% הנחה חלים על הטיסה הזו. ההנחה כבר מופחתת בסיכום למטה.',
    discountLine: 'הנחת יום הולדת ({percent}%)',
    fieldLabel: 'תאריך לידה של הטייס המפקד',
    fieldHint: 'מי שיטוס בפועל. אנו משתמשים בו כדי לבדוק את הטבת יום ההולדת ושומרים רק את היום והחודש.',
    required: 'נא להזין את תאריך הלידה של הטייס המפקד.',
    invalid: 'נא להזין תאריך לידה תקין.',
    future: 'תאריך הלידה לא יכול להיות בעתיד.',
    tooYoung: 'הטייס המפקד חייב להיות בן {minAge} לפחות ביום הטיסה.',
    tooOld: 'נא לבדוק את השנה: תאריך הלידה לא נראה תקין.',
    pricingUnavailable: 'לא ניתן היה לאמת את מחיר יום ההולדת. נסו שוב.',
    notEligible: 'אין הנחת יום הולדת בתאריך הטיסה הזה.',
    optOutLabel: 'מעדיפים להשתמש בקופון או בנקודות מועדון?',
    optedOutNote: 'הנחת יום ההולדת מושהית כדי לאפשר שימוש בקופון או בנקודות מועדון.',
    reenableLabel: 'החזרת הנחת יום ההולדת',
    suppressedByGiftCertNote: 'הנחת יום ההולדת מושהית אוטומטית בעת מימוש שובר טיסה.',
  },
  ru: {
    linkLabel: 'Как работает скидка ко дню рождения?',
    bannerTitle: 'С днём рождения, командир!',
    bannerSameMonth: 'В месяц вашего дня рождения на этот полёт действует скидка {percent}% — она уже учтена в расчёте ниже.',
    bannerGraceBefore: 'Ваш день рождения прошёл совсем недавно — скидка {percent}% ещё в силе и уже учтена ниже.',
    bannerGraceAfter: 'Ваш день рождения уже близко — скидка {percent}% действует на этот полёт и уже учтена ниже.',
    discountLine: 'Скидка ко дню рождения ({percent}%)',
    fieldLabel: 'Дата рождения пилота',
    fieldHint: 'Того, кто сядет за штурвал. Дата нужна, чтобы проверить возраст (от 10 лет) и право на скидку ко дню рождения; мы сохраняем только день и месяц.',
    required: 'Укажите дату рождения пилота.',
    invalid: 'Укажите корректную дату рождения.',
    future: 'Дата рождения не может быть в будущем.',
    tooYoung: 'Пилоту должно быть не менее {minAge} лет на дату полёта.',
    tooOld: 'Проверьте, пожалуйста, год рождения — кажется, вкралась опечатка.',
    pricingUnavailable: 'Не удалось подтвердить скидку ко дню рождения. Попробуйте ещё раз.',
    notEligible: 'На выбранную дату полёта скидка ко дню рождения не распространяется.',
    optOutLabel: 'Применить промокод или полётные баллы вместо скидки',
    optedOutNote: 'Скидка ко дню рождения временно отключена — теперь можно применить промокод или полётные баллы Клуба пилотов.',
    reenableLabel: 'Вернуть скидку ко дню рождения',
    suppressedByGiftCertNote: 'При оплате подарочным сертификатом на полёт скидка ко дню рождения не применяется (подарочные карты можно использовать вместе со скидкой).',
  },
  fr: {
    linkLabel: 'Comment fonctionne la remise anniversaire ?',
    bannerTitle: 'Joyeux anniversaire, Commandant.',
    bannerSameMonth: 'Votre mois d’anniversaire vous offre {percent} % de remise sur ce vol. Elle est déjà appliquée ci-dessous.',
    bannerGraceBefore: 'Votre anniversaire était il y a quelques jours : vos {percent} % restent valables. Ils sont déjà appliqués ci-dessous.',
    bannerGraceAfter: 'Votre anniversaire approche : vos {percent} % s’appliquent à ce vol. Ils sont déjà appliqués ci-dessous.',
    discountLine: 'Remise anniversaire ({percent} %)',
    fieldLabel: 'Date de naissance du commandant de bord',
    fieldHint: 'La personne qui pilotera. Nous l’utilisons pour vérifier l’offre anniversaire et ne conservons que le jour et le mois.',
    required: 'Saisissez la date de naissance du commandant de bord.',
    invalid: 'Saisissez une date de naissance valide.',
    future: 'La date de naissance ne peut pas être dans le futur.',
    tooYoung: 'Le commandant de bord doit avoir au moins {minAge} ans à la date du vol.',
    tooOld: 'Vérifiez l’année : cette date de naissance semble incorrecte.',
    pricingUnavailable: 'Le tarif anniversaire n’a pas pu être vérifié. Réessayez.',
    notEligible: 'Aucune remise anniversaire pour cette date de vol.',
    optOutLabel: 'Utiliser un coupon ou des points Crew Club',
    optedOutNote: 'La remise anniversaire est en pause afin que vous puissiez utiliser un coupon ou vos points Crew Club.',
    reenableLabel: 'Réactiver la remise anniversaire',
    suppressedByGiftCertNote: 'La remise anniversaire est automatiquement en pause lors de l’utilisation d’un bon de vol cadeau.',
  },
  ar: {
    linkLabel: 'كيف يعمل خصم عيد الميلاد؟',
    bannerTitle: 'عيد ميلاد سعيد أيها القبطان.',
    bannerSameMonth: 'شهر عيد ميلادك يمنحك خصم {percent}% على هذه الرحلة، وهو مطبق بالفعل أدناه.',
    bannerGraceBefore: 'مرّ عيد ميلادك قبل أيام قليلة، لذا ما زال خصم {percent}% ساريًا، وهو مطبق بالفعل أدناه.',
    bannerGraceAfter: 'عيد ميلادك على الأبواب، لذا ينطبق خصم {percent}% على هذه الرحلة، وهو مطبق بالفعل أدناه.',
    discountLine: 'خصم عيد الميلاد ({percent}%)',
    fieldLabel: 'تاريخ ميلاد قائد الطائرة',
    fieldHint: 'الشخص الذي سيقود الرحلة. نستخدمه للتحقق من عرض عيد الميلاد ونحتفظ باليوم والشهر فقط.',
    required: 'أدخل تاريخ ميلاد قائد الطائرة.',
    invalid: 'أدخل تاريخ ميلاد صحيحًا.',
    future: 'لا يمكن أن يكون تاريخ الميلاد في المستقبل.',
    tooYoung: 'يجب ألا يقل عمر قائد الطائرة عن {minAge} سنوات في تاريخ الرحلة.',
    tooOld: 'تحقق من السنة: لا يبدو تاريخ الميلاد هذا صحيحًا.',
    pricingUnavailable: 'تعذر التحقق من سعر عيد الميلاد. حاول مرة أخرى.',
    notEligible: 'لا ينطبق خصم عيد الميلاد على تاريخ الرحلة هذا.',
    optOutLabel: 'استخدام كوبون أو نقاط Crew Club بدلاً من ذلك',
    optedOutNote: 'تم إيقاف خصم عيد الميلاد مؤقتاً لإتاحة استخدام كوبون أو نقاط Crew Club.',
    reenableLabel: 'إعادة تفعيل خصم عيد الميلاد',
    suppressedByGiftCertNote: 'يتوقف خصم عيد الميلاد تلقائياً عند استخدام شهادة هدية طيران.',
  },
  es: {
    linkLabel: '¿Cómo funciona el descuento de cumpleaños?',
    bannerTitle: 'Feliz cumpleaños, Capitán.',
    bannerSameMonth: 'Tu mes de cumpleaños te da un {percent}% de descuento en este vuelo. Ya está aplicado abajo.',
    bannerGraceBefore: 'Tu cumpleaños fue hace pocos días, así que tu {percent}% sigue vigente. Ya está aplicado abajo.',
    bannerGraceAfter: 'Tu cumpleaños está a la vuelta de la esquina, así que tu {percent}% se aplica a este vuelo. Ya está aplicado abajo.',
    discountLine: 'Descuento de cumpleaños ({percent}%)',
    fieldLabel: 'Fecha de nacimiento del piloto al mando',
    fieldHint: 'La persona que volará. La usamos para comprobar la oferta de cumpleaños y solo conservamos el día y el mes.',
    required: 'Introduce la fecha de nacimiento del piloto al mando.',
    invalid: 'Introduce una fecha de nacimiento válida.',
    future: 'La fecha de nacimiento no puede ser futura.',
    tooYoung: 'El piloto al mando debe tener al menos {minAge} años en la fecha del vuelo.',
    tooOld: 'Revisa el año: esta fecha de nacimiento no parece correcta.',
    pricingUnavailable: 'No se pudo verificar el precio de cumpleaños. Inténtalo de nuevo.',
    notEligible: 'No hay descuento de cumpleaños para esta fecha de vuelo.',
    optOutLabel: 'Usar un cupón o puntos Crew Club en su lugar',
    optedOutNote: 'El descuento de cumpleaños está en pausa para que puedas aplicar un cupón o puntos Crew Club.',
    reenableLabel: 'Reactivar descuento de cumpleaños',
    suppressedByGiftCertNote: 'El descuento de cumpleaños se pausa automáticamente al canjear un certificado de regalo de vuelo.',
  },
  de: {
    linkLabel: 'Wie funktioniert der Geburtstagsrabatt?',
    bannerTitle: 'Alles Gute zum Geburtstag, Kapitän.',
    bannerSameMonth: 'Ihr Geburtstagsmonat schenkt Ihnen {percent}% Rabatt auf diesen Flug. Er ist unten bereits abgezogen.',
    bannerGraceBefore: 'Ihr Geburtstag war vor wenigen Tagen, daher gelten Ihre {percent}% noch. Sie sind unten bereits abgezogen.',
    bannerGraceAfter: 'Ihr Geburtstag steht kurz bevor, daher gelten {percent}% Rabatt für diesen Flug. Sie sind unten bereits abgezogen.',
    discountLine: 'Geburtstagsrabatt ({percent}%)',
    fieldLabel: 'Geburtsdatum des Pilot in Command',
    fieldHint: 'Die Person, die fliegen wird. Wir nutzen es zur Prüfung des Geburtstagsangebots und speichern nur Tag und Monat.',
    required: 'Bitte geben Sie das Geburtsdatum des Pilot in Command ein.',
    invalid: 'Bitte geben Sie ein gültiges Geburtsdatum ein.',
    future: 'Das Geburtsdatum darf nicht in der Zukunft liegen.',
    tooYoung: 'Der Pilot in Command muss am Flugdatum mindestens {minAge} Jahre alt sein.',
    tooOld: 'Bitte prüfen Sie das Jahr: Dieses Geburtsdatum wirkt unplausibel.',
    pricingUnavailable: 'Der Geburtstagspreis konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.',
    notEligible: 'Für dieses Flugdatum gilt kein Geburtstagsrabatt.',
    optOutLabel: 'Stattdessen Gutschein oder Crew Club Punkte nutzen',
    optedOutNote: 'Der Geburtstagsrabatt ist pausiert, damit Sie einen Gutschein oder Crew Club Punkte einlösen können.',
    reenableLabel: 'Geburtstagsrabatt wieder aktivieren',
    suppressedByGiftCertNote: 'Der Geburtstagsrabatt wird beim Einlösen eines Flug-Geschenkgutscheins automatisch pausiert.',
  },
};
