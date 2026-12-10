import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export interface DashboardVouchersCopy {
  // Option B Capped ₪200 Friend Gift Card Converter
  giftCardTitle: string;
  giftCardSubtitle: string;
  friendNameLabel: string;
  friendNamePlaceholder: string;
  friendEmailLabel: string;
  friendEmailPlaceholder: string;
  personalMessageLabel: string;
  personalMessagePlaceholder: string;
  sendGiftCardSubmit: string;
  sendingLabel: string;
  cooldownNotice: string;
  giftCardSuccessTitle: string;
  giftCardEmailSentNote: string;
  giftCardManualShareNote: string;
  giftCardCodeEmailedOnly: string;
  giftCardError: string;
  // Dashboard Crew Club Tabs & Persistent Wallet
  tabWallet: string;
  tabWingman: string;
  tabActivity: string;
  useAtCheckoutCta: string;
  redeemVoucherCta: string;
  convertedPlanCodeTitle: string;
  receivedForYouLabel: string;
  fromSenderLabel: string;
  showAllLabel: string;
  showFewerLabel: string;
  myVouchersTitle: string;
  myVouchersSubtitle: string;
  emptyVouchers: string;
  flightVoucherLabel: string;
  planVoucherLabel: string;
  statusActive: string;
  statusUsed: string;
  statusPending: string;
  statusArchived: string;
  shareWhatsappCta: string;
  shareEmailCta: string;
  copyCodeCta: string;
  copiedCta: string;
  myGiftCardsTitle: string;
  balanceRemainingLabel: string;
  sentToLabel: string;
  giftCardDisabledBadge: string;
  voucherShareMessage: string;
  // Wingman Direct WhatsApp & Email Invite Composer
  inviteComposerTitle: string;
  inviteComposerHint: string;
  friendNameInputLabel: string;
  friendNameInputPlaceholder: string;
  whatsappLabel: string;
  whatsappPlaceholder: string;
  whatsappSendCta: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailSendCta: string;
  nativeShareCta: string;
  inviteMessageTemplate: string;
  inviteEmailSubject: string;
}

export const DASHBOARD_VOUCHERS_COPY: LocalizedRecord<DashboardVouchersCopy> = {
  en: {
    giftCardTitle: '₪200 Friend Gift Card',
    giftCardSubtitle: 'Convert 2,200 Flight Points into an official ₪200 Sim Dream Gift Card emailed to a friend — unlimited conversions, never expires.',
    friendNameLabel: 'Friend’s name (optional)', friendNamePlaceholder: 'e.g. Dana',
    friendEmailLabel: 'Friend’s email (optional — sends official Gift Card)', friendEmailPlaceholder: 'friend@example.com',
    personalMessageLabel: 'Personal note (optional, max 300 chars)', personalMessagePlaceholder: 'Enjoy your Boeing 737 MAX flight in Tel Aviv.',
    sendGiftCardSubmit: 'Issue ₪200 Gift Card', sendingLabel: 'Issuing Gift Card…',
    cooldownNotice: 'Limit 1 Friend Gift Card per 30 days. Next eligible date: {date}.',
    giftCardSuccessTitle: 'Your ₪200 Friend Gift Card is ready',
    giftCardEmailSentNote: 'Official Gift Card email sent directly to your friend.',
    giftCardManualShareNote: 'Copy and share this Gift Card code with your friend.',
    giftCardCodeEmailedOnly: 'Full Gift Card code delivered by email (ending ****-{suffix}).',
    giftCardError: 'Could not issue the Gift Card right now. Please try again.',
    tabWallet: 'Wallet & Rewards', tabWingman: 'Wingman Referrals', tabActivity: 'Points Activity',
    useAtCheckoutCta: 'Use at checkout', redeemVoucherCta: 'Use now',
    convertedPlanCodeTitle: 'Your Flight Track Voucher code',
    receivedForYouLabel: 'For you · full code sent by email',
    fromSenderLabel: 'From {sender} · full code sent by email',
    showAllLabel: 'Show all ({count})', showFewerLabel: 'Show fewer',
    myVouchersTitle: 'My Vouchers & Gift Cards',
    myVouchersSubtitle: 'Official single-use Vouchers and Gift Cards linked to your Crew Club account.',
    emptyVouchers: 'No vouchers or Gift Cards issued yet — converted codes appear here automatically.',
    flightVoucherLabel: 'Flight Voucher', planVoucherLabel: 'Flight Track Voucher',
    statusActive: 'Active', statusUsed: 'Used', statusPending: 'Pending', statusArchived: 'Archived',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'Email', copyCodeCta: 'Copy', copiedCta: 'Copied',
    myGiftCardsTitle: 'My Gift Cards',
    balanceRemainingLabel: '{balance} / {initial} remaining',
    sentToLabel: 'Sent to {recipient}', giftCardDisabledBadge: 'Disabled',
    voucherShareMessage: 'Here is a {amount} Sim Dream voucher for the Boeing 737 MAX simulator in Tel Aviv. Use code {code} at checkout: {url}',
    inviteComposerTitle: 'Send a Personal Wingman Invite',
    inviteComposerHint: 'Opens directly in your own WhatsApp or Email app — Sim Dream never texts or emails your friends.',
    friendNameInputLabel: 'Friend’s name (optional)', friendNameInputPlaceholder: 'e.g. Dana',
    whatsappLabel: 'WhatsApp number (optional)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'Send via WhatsApp',
    emailLabel: 'Friend’s email (optional)', emailPlaceholder: 'friend@example.com', emailSendCta: 'Send via Email',
    nativeShareCta: 'Share',
    inviteMessageTemplate: 'Hey{name}, come fly the Boeing 737 MAX simulator in Tel Aviv — here is {discount} off your first 60m+ flight at Sim Dream: {url}',
    inviteEmailSubject: 'Fly a Boeing 737 MAX in Tel Aviv — ₪50 Wingman Invite',
  },
  he: {
    giftCardTitle: 'כרטיס מתנה לחבר ב-₪200',
    giftCardSubtitle: 'המירו 2,200 נקודות טיסה לכרטיס מתנה רשמי ב-₪200 של Sim Dream הנשלח במייל לחבר — ללא הגבלת כמות וללא תפוגה.',
    friendNameLabel: 'שם החבר/ה (אופציונלי)', friendNamePlaceholder: 'לדוגמה: דנה',
    friendEmailLabel: 'אימייל החבר/ה (אופציונלי — שולח כרטיס מתנה רשמי)', friendEmailPlaceholder: 'friend@example.com',
    personalMessageLabel: 'הקדשה אישית (אופציונלי, עד 300 תווים)', personalMessagePlaceholder: 'טיסה מהנה ב-Boeing 737 MAX בתל אביב.',
    sendGiftCardSubmit: 'הנפקת כרטיס מתנה ב-₪200', sendingLabel: 'מנפיק כרטיס מתנה…',
    cooldownNotice: 'מגבלה של כרטיס מתנה 1 לחבר בכל 30 יום. מועד הזכאות הבא: {date}.',
    giftCardSuccessTitle: 'כרטיס המתנה שלכם ב-₪200 מוכן',
    giftCardEmailSentNote: 'כרטיס המתנה הרשמי נשלח ישירות למייל של החבר/ה.',
    giftCardManualShareNote: 'העתיקו ושתפו את קוד כרטיס המתנה עם החבר/ה.',
    giftCardCodeEmailedOnly: 'קוד כרטיס המתנה המלא נשלח במייל (סיומת ****-{suffix}).',
    giftCardError: 'לא ניתן להנפיק כרטיס מתנה כרגע. נסו שוב.',
    tabWallet: 'ארנק ושוברים', tabWingman: 'חבר מביא חבר', tabActivity: 'פעילות נקודות',
    useAtCheckoutCta: 'מימוש בהזמנה', redeemVoucherCta: 'מימוש כעת',
    convertedPlanCodeTitle: 'קוד שובר מסלול הטיסה שלכם',
    receivedForYouLabel: 'עבורכם · הקוד המלא נשלח במייל',
    fromSenderLabel: 'מאת {sender} · הקוד המלא נשלח במייל',
    showAllLabel: 'הצגת הכול ({count})', showFewerLabel: 'הצגה מצומצמת',
    myVouchersTitle: 'השוברים וכרטיסי המתנה שלי',
    myVouchersSubtitle: 'שוברים חד-פעמיים רשמיים וכרטיסי מתנה המשויכים לחשבון מועדון הצוות שלכם.',
    emptyVouchers: 'עדיין לא הונפקו שוברים או כרטיסי מתנה — קודים שתמירו יופיעו כאן אוטומטית.',
    flightVoucherLabel: 'שובר טיסה', planVoucherLabel: 'שובר מסלול טיסה',
    statusActive: 'פעיל', statusUsed: 'מומש', statusPending: 'ממתין', statusArchived: 'בארכיון',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'אימייל', copyCodeCta: 'העתקה', copiedCta: 'הועתק',
    myGiftCardsTitle: 'כרטיסי המתנה שלי',
    balanceRemainingLabel: 'יתרה: {balance} מתוך {initial}',
    sentToLabel: 'נשלח אל {recipient}', giftCardDisabledBadge: 'מושבת',
    voucherShareMessage: 'מצורף שובר של Sim Dream על סך {amount} לסימולטור Boeing 737 MAX בתל אביב. הזינו את הקוד {code} בעמוד ההזמנה: {url}',
    inviteComposerTitle: 'שליחת הזמנת Wingman אישית',
    inviteComposerHint: 'נפתח ישירות באפליקציית ה-WhatsApp או המייל שלכם — Sim Dream לעולם לא שולחת הודעות לחברים שלכם במקומכם.',
    friendNameInputLabel: 'שם החבר/ה (אופציונלי)', friendNameInputPlaceholder: 'לדוגמה: דנה',
    whatsappLabel: 'מספר WhatsApp (אופציונלי)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'שליחה ב-WhatsApp',
    emailLabel: 'אימייל החבר/ה (אופציונלי)', emailPlaceholder: 'friend@example.com', emailSendCta: 'שליחה באימייל',
    nativeShareCta: 'שיתוף',
    inviteMessageTemplate: 'היי{name}, מזמינים אותך לטוס בסימולטור Boeing 737 MAX בתל אביב — הנה {discount} הנחה לטיסה הראשונה (60 דק׳+) ב-Sim Dream: {url}',
    inviteEmailSubject: 'הזמנת Wingman לטיסת Boeing 737 MAX בתל אביב — ₪50 הנחה',
  },
  ru: {
    giftCardTitle: 'Подарочная карта другу на ₪200',
    giftCardSubtitle: 'Обменяйте 2 200 б. на официальную подарочную карту Sim Dream на ₪200 с отправкой другу — без ограничений по количеству и без срока действия.',
    friendNameLabel: 'Имя друга (необязательно)', friendNamePlaceholder: 'Например, Анна',
    friendEmailLabel: 'Email друга (необязательно — отправит официальную карту)', friendEmailPlaceholder: 'friend@example.com',
    personalMessageLabel: 'Личное сообщение (необязательно, до 300 симв.)', personalMessagePlaceholder: 'Удачного полёта на Boeing 737 MAX в Тель-Авиве.',
    sendGiftCardSubmit: 'Выпустить карту на ₪200', sendingLabel: 'Выпуск карты…',
    cooldownNotice: 'Лимит: 1 подарочная карта другу за 30 дней. Следующая доступная дата: {date}.',
    giftCardSuccessTitle: 'Подарочная карта на ₪200 готова',
    giftCardEmailSentNote: 'Официальная подарочная карта отправлена на email друга.',
    giftCardManualShareNote: 'Скопируйте и передайте этот код карты вашему другу.',
    giftCardCodeEmailedOnly: 'Полный код подарочной карты отправлен на email (окончание ****-{suffix}).',
    giftCardError: 'Сейчас не удалось выпустить подарочную карту. Попробуйте ещё раз.',
    tabWallet: 'Кошелёк и награды', tabWingman: 'Пригласить друга', tabActivity: 'История баллов',
    useAtCheckoutCta: 'Списать при заказе', redeemVoucherCta: 'Использовать',
    convertedPlanCodeTitle: 'Ваш код ваучера на абонемент',
    receivedForYouLabel: 'Для вас · полный код отправлен на email',
    fromSenderLabel: 'От {sender} · полный код отправлен на email',
    showAllLabel: 'Показать все ({count})', showFewerLabel: 'Свернуть',
    myVouchersTitle: 'Мои ваучеры и подарочные карты',
    myVouchersSubtitle: 'Официальные одноразовые ваучеры и подарочные карты вашего аккаунта Клуба пилотов.',
    emptyVouchers: 'Выпущенных ваучеров и карт пока нет — все созданные коды появятся здесь.',
    flightVoucherLabel: 'Ваучер на полёт', planVoucherLabel: 'Ваучер на абонемент',
    statusActive: 'Активен', statusUsed: 'Использован', statusPending: 'Ожидает', statusArchived: 'В архиве',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'Email', copyCodeCta: 'Копировать', copiedCta: 'Скопировано',
    myGiftCardsTitle: 'Мои подарочные карты',
    balanceRemainingLabel: 'Остаток: {balance} из {initial}',
    sentToLabel: 'Отправлена: {recipient}', giftCardDisabledBadge: 'Отключена',
    voucherShareMessage: 'Дарю ваучер Sim Dream на {amount} в тренажёр Boeing 737 MAX в Тель-Авиве. Введите код {code} при бронировании: {url}',
    inviteComposerTitle: 'Отправить личное приглашение Wingman',
    inviteComposerHint: 'Откроется в вашем WhatsApp или почтовом клиенте — Sim Dream не отправляет рассылки вашим друзьям.',
    friendNameInputLabel: 'Имя друга (необязательно)', friendNameInputPlaceholder: 'Например, Анна',
    whatsappLabel: 'Номер WhatsApp (необязательно)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'Отправить в WhatsApp',
    emailLabel: 'Email друга (необязательно)', emailPlaceholder: 'friend@example.com', emailSendCta: 'Отправить по Email',
    nativeShareCta: 'Поделиться',
    inviteMessageTemplate: 'Привет{name}, попробуй тренажёр Boeing 737 MAX в Тель-Авиве — вот скидка {discount} на первый полёт от 60 мин. в Sim Dream: {url}',
    inviteEmailSubject: 'Полетай на Boeing 737 MAX в Тель-Авиве — скидка ₪50 от друга',
  },
  fr: {
    giftCardTitle: 'Carte cadeau proche de ₪200',
    giftCardSubtitle: 'Convertissez 2 200 Flight Points en carte cadeau officielle Sim Dream de ₪200 envoyée à un proche — sans limite de quantité et sans expiration.',
    friendNameLabel: 'Prénom de votre proche (facultatif)', friendNamePlaceholder: 'ex. Claire',
    friendEmailLabel: 'E-mail de votre proche (facultatif — envoie la carte officielle)', friendEmailPlaceholder: 'ami@exemple.com',
    personalMessageLabel: 'Message personnel (facultatif, 300 car. max)', personalMessagePlaceholder: 'Bon vol en Boeing 737 MAX à Tel-Aviv.',
    sendGiftCardSubmit: 'Émettre la carte de ₪200', sendingLabel: 'Émission en cours…',
    cooldownNotice: 'Limite : 1 carte cadeau proche tous les 30 jours. Prochaine date disponible : {date}.',
    giftCardSuccessTitle: 'Votre carte cadeau de ₪200 est prête',
    giftCardEmailSentNote: 'La carte cadeau officielle a été envoyée par e-mail à votre proche.',
    giftCardManualShareNote: 'Copiez et partagez ce code de carte cadeau avec votre proche.',
    giftCardCodeEmailedOnly: 'Le code complet a été envoyé par e-mail (fin ****-{suffix}).',
    giftCardError: 'Impossible d’émettre la carte cadeau pour le moment. Veuillez réessayer.',
    tabWallet: 'Portefeuille & bons', tabWingman: 'Parrainage Wingman', tabActivity: 'Historique',
    useAtCheckoutCta: 'Utiliser à la réservation', redeemVoucherCta: 'Utiliser',
    convertedPlanCodeTitle: 'Votre code bon parcours',
    receivedForYouLabel: 'Pour vous · code complet envoyé par e-mail',
    fromSenderLabel: 'De {sender} · code complet envoyé par e-mail',
    showAllLabel: 'Tout afficher ({count})', showFewerLabel: 'Réduire',
    myVouchersTitle: 'Mes bons & cartes cadeaux',
    myVouchersSubtitle: 'Bons officiels à usage unique et cartes cadeaux associés à votre compte Crew Club.',
    emptyVouchers: 'Aucun bon ni carte cadeau émis pour l’instant — vos codes convertis apparaîtront ici.',
    flightVoucherLabel: 'Bon de vol', planVoucherLabel: 'Bon parcours',
    statusActive: 'Actif', statusUsed: 'Utilisé', statusPending: 'En attente', statusArchived: 'Archivé',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'E-mail', copyCodeCta: 'Copier', copiedCta: 'Copié',
    myGiftCardsTitle: 'Mes cartes cadeaux',
    balanceRemainingLabel: 'Solde : {balance} / {initial}',
    sentToLabel: 'Envoyée à {recipient}', giftCardDisabledBadge: 'Désactivée',
    voucherShareMessage: 'Voici un bon Sim Dream de {amount} pour le simulateur Boeing 737 MAX à Tel-Aviv. Utilise le code {code} lors de la réservation : {url}',
    inviteComposerTitle: 'Envoyer une invitation Wingman personnelle',
    inviteComposerHint: 'S’ouvre directement dans votre propre WhatsApp ou messagerie — Sim Dream n’envoie jamais de messages à vos proches.',
    friendNameInputLabel: 'Prénom de votre proche (facultatif)', friendNameInputPlaceholder: 'ex. Claire',
    whatsappLabel: 'Numéro WhatsApp (facultatif)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'Envoyer par WhatsApp',
    emailLabel: 'E-mail de votre proche (facultatif)', emailPlaceholder: 'ami@exemple.com', emailSendCta: 'Envoyer par e-mail',
    nativeShareCta: 'Partager',
    inviteMessageTemplate: 'Salut{name}, viens piloter le simulateur Boeing 737 MAX à Tel-Aviv — voici {discount} offerts sur ton premier vol 60m+ chez Sim Dream : {url}',
    inviteEmailSubject: 'Pilote un Boeing 737 MAX à Tel-Aviv — ₪50 offerts (Wingman)',
  },
  ar: {
    giftCardTitle: 'بطاقة هدية لصديق بقيمة ₪200',
    giftCardSubtitle: 'حوّل 2,200 نقطة طيران إلى بطاقة هدية رسمية من Sim Dream بقيمة ₪200 تُرسل بالبريد لصديق — بلا حد للعدد وبلا انتهاء صلاحية.',
    friendNameLabel: 'اسم الصديق (اختياري)', friendNamePlaceholder: 'مثال: سارة',
    friendEmailLabel: 'البريد الإلكتروني للصديق (اختياري — يرسل البطاقة الرسمية)', friendEmailPlaceholder: 'friend@example.com',
    personalMessageLabel: 'رسالة شخصية (اختياري، حتى 300 حرف)', personalMessagePlaceholder: 'رحلة ممتعة في محاكي Boeing 737 MAX في تل أبيب.',
    sendGiftCardSubmit: 'إصدار بطاقة هدية بقيمة ₪200', sendingLabel: 'جارٍ إصدار البطاقة…',
    cooldownNotice: 'الحد المسموح هو بطاقة هدية 1 كل 30 يوماً. تاريخ الاستحقاق التالي: {date}.',
    giftCardSuccessTitle: 'بطاقة الهدية بقيمة ₪200 جاهزة',
    giftCardEmailSentNote: 'تم إرسال بطاقة الهدية الرسمية مباشرة إلى بريد صديقك.',
    giftCardManualShareNote: 'انسخ رمز بطاقة الهدية وشاركه مع صديقك.',
    giftCardCodeEmailedOnly: 'تم إرسال رمز البطاقة الكامل بالبريد الإلكتروني (ينتهي بـ ****-{suffix}).',
    giftCardError: 'تعذّر إصدار بطاقة الهدية حالياً. يرجى المحاولة مجدداً.',
    tabWallet: 'المحفظة والمكافآت', tabWingman: 'دعوة Wingman', tabActivity: 'سجل النقاط',
    useAtCheckoutCta: 'استخدم عند الحجز', redeemVoucherCta: 'استخدام الآن',
    convertedPlanCodeTitle: 'رمز قسيمة مسار الطيران الخاص بك',
    receivedForYouLabel: 'لك · الرمز الكامل أُرسل بالبريد الإلكتروني',
    fromSenderLabel: 'من {sender} · الرمز الكامل أُرسل بالبريد الإلكتروني',
    showAllLabel: 'عرض الكل ({count})', showFewerLabel: 'عرض أقل',
    myVouchersTitle: 'قسائمي وبطاقات الهدايا',
    myVouchersSubtitle: 'قسائم رسمية لمرة واحدة وبطاقات هدايا مرتبطة بحسابك في نادي الطاقم.',
    emptyVouchers: 'لا توجد قسائم أو بطاقات هدايا صادرة بعد — ستظهر الأكواد المحوّلة هنا تلقائياً.',
    flightVoucherLabel: 'قسيمة رحلة', planVoucherLabel: 'قسيمة مسار طيران',
    statusActive: 'فعّالة', statusUsed: 'مُستخدمة', statusPending: 'قيد الانتظار', statusArchived: 'مؤرشفة',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'البريد', copyCodeCta: 'نسخ', copiedCta: 'تم النسخ',
    myGiftCardsTitle: 'بطاقات الهدايا الخاصة بي',
    balanceRemainingLabel: 'المتبقي: {balance} من {initial}',
    sentToLabel: 'أُرسلت إلى {recipient}', giftCardDisabledBadge: 'معطّلة',
    voucherShareMessage: 'إليك قسيمة Sim Dream بقيمة {amount} لمحاكي Boeing 737 MAX في تل أبيب. استخدم الرمز {code} عند الحجز: {url}',
    inviteComposerTitle: 'إرسال دعوة Wingman شخصية',
    inviteComposerHint: 'يفتح مباشرة في تطبيق WhatsApp أو البريد الخاص بك — لا ترسل Sim Dream رسائل لأصدقائك نيابةً عنك.',
    friendNameInputLabel: 'اسم الصديق (اختياري)', friendNameInputPlaceholder: 'مثال: سارة',
    whatsappLabel: 'رقم WhatsApp (اختياري)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'إرسال عبر WhatsApp',
    emailLabel: 'البريد الإلكتروني للصديق (اختياري)', emailPlaceholder: 'friend@example.com', emailSendCta: 'إرسال عبر البريد',
    nativeShareCta: 'مشاركة',
    inviteMessageTemplate: 'مرحباً{name}، جرّب قيادة محاكي Boeing 737 MAX في تل أبيب — إليك خصم {discount} على أول رحلة (60m+) في Sim Dream: {url}',
    inviteEmailSubject: 'دعوة Wingman لقيادة Boeing 737 MAX في تل أبيب — خصم ₪50',
  },
  es: {
    giftCardTitle: 'Tarjeta regalo para amigo de ₪200',
    giftCardSubtitle: 'Convierte 2,200 Flight Points en una tarjeta regalo oficial de Sim Dream de ₪200 enviada a un amigo — sin límite de conversiones y sin caducidad.',
    friendNameLabel: 'Nombre de tu amigo (opcional)', friendNamePlaceholder: 'p. ej. Ana',
    friendEmailLabel: 'Email de tu amigo (opcional — envía la tarjeta oficial)', friendEmailPlaceholder: 'amigo@ejemplo.com',
    personalMessageLabel: 'Mensaje personal (opcional, máx. 300 car.)', personalMessagePlaceholder: 'Disfruta tu vuelo en Boeing 737 MAX en Tel Aviv.',
    sendGiftCardSubmit: 'Emitir tarjeta de ₪200', sendingLabel: 'Emitiendo tarjeta…',
    cooldownNotice: 'Límite: 1 tarjeta regalo para amigo cada 30 días. Próxima fecha disponible: {date}.',
    giftCardSuccessTitle: 'Tu tarjeta regalo de ₪200 está lista',
    giftCardEmailSentNote: 'Se envió el correo oficial de la tarjeta regalo directamente a tu amigo.',
    giftCardManualShareNote: 'Copia y comparte este código de tarjeta regalo con tu amigo.',
    giftCardCodeEmailedOnly: 'El código completo se envió por email (terminación ****-{suffix}).',
    giftCardError: 'No se pudo emitir la tarjeta regalo ahora. Inténtalo de nuevo.',
    tabWallet: 'Cartera y bonos', tabWingman: 'Invitar amigos', tabActivity: 'Actividad',
    useAtCheckoutCta: 'Usar al reservar', redeemVoucherCta: 'Usar ahora',
    convertedPlanCodeTitle: 'Tu código de bono de recorrido',
    receivedForYouLabel: 'Para ti · código completo enviado por email',
    fromSenderLabel: 'De {sender} · código completo enviado por email',
    showAllLabel: 'Ver todo ({count})', showFewerLabel: 'Ver menos',
    myVouchersTitle: 'Mis bonos y tarjetas regalo',
    myVouchersSubtitle: 'Bonos oficiales de un solo uso y tarjetas regalo vinculados a tu cuenta Crew Club.',
    emptyVouchers: 'Aún no hay bonos ni tarjetas regalo emitidos — los códigos que conviertas aparecerán aquí.',
    flightVoucherLabel: 'Bono de vuelo', planVoucherLabel: 'Bono de pack',
    statusActive: 'Activo', statusUsed: 'Usado', statusPending: 'Pendiente', statusArchived: 'Archivado',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'Email', copyCodeCta: 'Copiar', copiedCta: 'Copiado',
    myGiftCardsTitle: 'Mis tarjetas regalo',
    balanceRemainingLabel: 'Saldo: {balance} / {initial}',
    sentToLabel: 'Enviada a {recipient}', giftCardDisabledBadge: 'Desactivada',
    voucherShareMessage: 'Te comparto un bono Sim Dream de {amount} para el simulador Boeing 737 MAX en Tel Aviv. Usa el código {code} al reservar: {url}',
    inviteComposerTitle: 'Enviar invitación personal Wingman',
    inviteComposerHint: 'Se abre directamente en tu propio WhatsApp o correo — Sim Dream nunca escribe a tus amigos.',
    friendNameInputLabel: 'Nombre de tu amigo (opcional)', friendNameInputPlaceholder: 'p. ej. Ana',
    whatsappLabel: 'Número de WhatsApp (opcional)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'Enviar por WhatsApp',
    emailLabel: 'Email de tu amigo (opcional)', emailPlaceholder: 'amigo@ejemplo.com', emailSendCta: 'Enviar por Email',
    nativeShareCta: 'Compartir',
    inviteMessageTemplate: 'Hola{name}, ven a volar el simulador Boeing 737 MAX en Tel Aviv — aquí tienes {discount} de descuento en tu primer vuelo de 60m+ en Sim Dream: {url}',
    inviteEmailSubject: 'Vuela un Boeing 737 MAX en Tel Aviv — ₪50 de regalo (Wingman)',
  },
  de: {
    giftCardTitle: '₪200 Freunde-Geschenkkarte',
    giftCardSubtitle: 'Wandeln Sie 2,200 Flight Points in eine offizielle ₪200 Sim Dream Geschenkkarte per E-Mail an Freunde um — unbegrenzt oft und ohne Verfall.',
    friendNameLabel: 'Name des Empfängers (optional)', friendNamePlaceholder: 'z. B. Max',
    friendEmailLabel: 'E-Mail des Empfängers (optional — sendet offizielle Karte)', friendEmailPlaceholder: 'freund@beispiel.de',
    personalMessageLabel: 'Persönliche Nachricht (optional, max. 300 Zeichen)', personalMessagePlaceholder: 'Viel Spaß im Boeing 737 MAX Simulator in Tel Aviv.',
    sendGiftCardSubmit: '₪200 Geschenkkarte ausstellen', sendingLabel: 'Geschenkkarte wird erstellt…',
    cooldownNotice: 'Limit: 1 Freunde-Geschenkkarte alle 30 Tage. Nächstes mögliches Datum: {date}.',
    giftCardSuccessTitle: 'Ihre ₪200 Freunde-Geschenkkarte ist bereit',
    giftCardEmailSentNote: 'Die offizielle Geschenkkarte wurde direkt per E-Mail versendet.',
    giftCardManualShareNote: 'Kopieren Sie diesen Geschenkkarten-Code und teilen Sie ihn direkt.',
    giftCardCodeEmailedOnly: 'Der vollständige Code wurde per E-Mail gesendet (Endung ****-{suffix}).',
    giftCardError: 'Geschenkkarte konnte gerade nicht erstellt werden. Bitte erneut versuchen.',
    tabWallet: 'Wallet & Prämien', tabWingman: 'Wingman-Empfehlung', tabActivity: 'Punkteverlauf',
    useAtCheckoutCta: 'Beim Buchen nutzen', redeemVoucherCta: 'Jetzt nutzen',
    convertedPlanCodeTitle: 'Ihr Flugpaket-Voucher-Code',
    receivedForYouLabel: 'Für Sie · vollständiger Code per E-Mail gesendet',
    fromSenderLabel: 'Von {sender} · vollständiger Code per E-Mail gesendet',
    showAllLabel: 'Alle anzeigen ({count})', showFewerLabel: 'Weniger anzeigen',
    myVouchersTitle: 'Meine Gutscheine & Geschenkkarten',
    myVouchersSubtitle: 'Offizielle Einmal-Gutscheine und Geschenkkarten in Ihrem Crew-Club-Konto.',
    emptyVouchers: 'Noch keine Gutscheine oder Geschenkkarten erstellt — umgewandelte Codes erscheinen hier automatisch.',
    flightVoucherLabel: 'Flugvoucher', planVoucherLabel: 'Flugpaket-Voucher',
    statusActive: 'Aktiv', statusUsed: 'Eingelöst', statusPending: 'Ausstehend', statusArchived: 'Archiviert',
    shareWhatsappCta: 'WhatsApp', shareEmailCta: 'E-Mail', copyCodeCta: 'Kopieren', copiedCta: 'Kopiert',
    myGiftCardsTitle: 'Meine Geschenkkarten',
    balanceRemainingLabel: 'Restguthaben: {balance} / {initial}',
    sentToLabel: 'Gesendet an {recipient}', giftCardDisabledBadge: 'Deaktiviert',
    voucherShareMessage: 'Hier ist ein Sim Dream Gutschein über {amount} für den Boeing 737 MAX Simulator in Tel Aviv. Code {code} beim Buchen eingeben: {url}',
    inviteComposerTitle: 'Persönliche Wingman-Einladung senden',
    inviteComposerHint: 'Öffnet direkt Ihr eigenes WhatsApp oder E-Mail-Programm — Sim Dream kontaktiert Ihre Freunde niemals.',
    friendNameInputLabel: 'Name (optional)', friendNameInputPlaceholder: 'z. B. Max',
    whatsappLabel: 'WhatsApp-Nummer (optional)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'Per WhatsApp senden',
    emailLabel: 'E-Mail des Freundes (optional)', emailPlaceholder: 'freund@beispiel.de', emailSendCta: 'Per E-Mail senden',
    nativeShareCta: 'Teilen',
    inviteMessageTemplate: 'Hallo{name}, probier den Boeing 737 MAX Simulator in Tel Aviv aus — hier sind {discount} Rabatt auf deinen ersten Flug ab 60m+ bei Sim Dream: {url}',
    inviteEmailSubject: 'Boeing 737 MAX Simulator in Tel Aviv — ₪50 Wingman-Einladung',
  },
};

export function getDashboardVouchersCopy(language: SupportedLanguage): DashboardVouchersCopy {
  return DASHBOARD_VOUCHERS_COPY[language] ?? DASHBOARD_VOUCHERS_COPY.en;
}
