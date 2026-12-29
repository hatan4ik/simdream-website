import type { Language } from '@/lib/i18n/languages';

export interface GiftCertEmailCopy {
  locale: Language;
  dir: 'rtl' | 'ltr';
  headerKicker: string;
  headingPrefix: string;
  headerSubline: string;
  passengerLabel: string;
  giftFromLabel: string;
  defaultRecipient: string;
  defaultSender: string;
  durationUnit: string;
  directLinkLabel: string;
  qrAlt: (code: string) => string;
  quoteOpen: string;
  quoteClose: string;
  textQuoteOpen: string;
  textQuoteClose: string;
  packageTitles: Readonly<Record<string, string>>;
  codeBoxLabel: string;
  priceLockedLabel: string;
  validUntilPrefix: string;
  validUntilSuffix: string;
  ctaLabel: string;
  printablePassLabel: string;
  qrAttachedHint: string;
  preferLaterLead: string;
  preferLaterMid: string;
  preferLaterTail: string;
  orderRefLabel: string;
  venueFooter: string;
  subjectDirect: (senderName: string) => string;
  subjectPrint: (durationMinutes: number) => string;
  receiptSubject: (durationMinutes: number, recipientName: string) => string;
  receiptHeading: string;
  receiptHi: (senderName: string) => string;
  receiptSentPrefix: string;
  receiptSentMid: string;
  receiptCodeLabel: string;
  receiptValidLabel: string;
}

const VENUE_EN = 'SimDream Flight Center • Gershon Shatz St 36, Tel Aviv-Yafo • 055-507-1307 • simdream.co.il';
const VENUE_HE = 'מרכז הסימולטור SimDream • גרשון ש"ץ 36, תל אביב-יפו • 055-507-1307 • simdream.co.il';

export const GIFT_CERT_EMAIL_COPY: Record<Language, GiftCertEmailCopy> = {
  en: {
    locale: 'en',
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Flight Gift Certificate —',
    headerSubline: '1:1 Boeing 737 MAX Cockpit · Licensed Pilot Instructor · Up to 2 Free Jumpseats',
    passengerLabel: 'Pilot in Command:',
    giftFromLabel: 'Gift From:',
    defaultRecipient: 'Captain',
    defaultSender: 'SimDream Guest',
    durationUnit: 'min',
    directLinkLabel: 'Direct link:',
    qrAlt: (code) => `Scan to redeem Gift Certificate ${code}`,
    quoteOpen: '“', quoteClose: '”', textQuoteOpen: '"', textQuoteClose: '"',
    packageTitles: {
      'pkg-discovery-30': 'Discovery Flight (30m)',
      'pkg-captain-60': 'Captain for an Hour (60m)',
      'pkg-ultimate-90': 'Captains’ Challenge (90m)',
      'pkg-grand-120': 'Grand Captain’s Odyssey (120m)',
      'pkg-promo-45': 'Daytime Special (45m)',
    },
    codeBoxLabel: 'Gift Certificate Code (Scan QR or Enter at Checkout)',
    priceLockedLabel: 'Price-locked value:',
    validUntilPrefix: 'Valid until',
    validUntilSuffix: '· Price-locked for 2 years',
    ctaLabel: 'Book & Redeem Your Flight →',
    printablePassLabel: 'Open Printable Boarding Pass',
    qrAttachedHint: 'QR PNG attached · Tap to open pass',
    preferLaterLead: 'Prefer to book later? Visit',
    preferLaterMid: 'select the',
    preferLaterTail: 'and enter this code in the Gift Code or Promo Code box:',
    orderRefLabel: 'Order Reference:',
    venueFooter: VENUE_EN,
    subjectDirect: (s) => `Your Boeing 737 MAX Flight Gift Certificate from ${s}`,
    subjectPrint: (d) => `Your Printable SimDream Flight Gift Certificate (${d}m)`,
    receiptSubject: (d, r) => `Confirmed: Your ${d}-Min SimDream Gift Certificate was sent to ${r}`,
    receiptHeading: 'Gift Certificate Delivered',
    receiptHi: (s) => `Hi ${s},`,
    receiptSentPrefix: 'Your Gift Certificate has been issued and sent to',
    receiptSentMid: 'for',
    receiptCodeLabel: 'Certificate Code:',
    receiptValidLabel: 'Valid Until:',
  },
  he: {
    locale: 'he',
    dir: 'rtl',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • תל אביב',
    headingPrefix: 'שובר מתנה לטיסה —',
    headerSubline: 'תא טייס 1:1 בואינג 737 MAX · טייס ומדריך מנוסה · עד 2 מלווים בחינם',
    passengerLabel: 'נוסע/ת:',
    giftFromLabel: 'מתנה מאת:',
    defaultRecipient: 'קברניט/ית',
    defaultSender: 'אורח/ת SimDream',
    durationUnit: 'דק׳',
    directLinkLabel: 'קישור ישיר:',
    qrAlt: (code) => `סרקו למימוש שובר הטיסה ${code}`,
    quoteOpen: '״', quoteClose: '״', textQuoteOpen: '"', textQuoteClose: '"',
    packageTitles: {
      'pkg-discovery-30': 'טיסת טעימה — בואינג 737 (30 דק׳)',
      'pkg-captain-60': 'קברניט לשעה (60 דק׳)',
      'pkg-ultimate-90': 'אתגר הקברניטים (90 דק׳)',
      'pkg-grand-120': 'אודיסיאת הקברניט הגדולה (120 דק׳)',
      'pkg-promo-45': 'טיסת צוהריים · א׳–ג׳ (45 דק׳)',
    },
    codeBoxLabel: 'קוד שובר הטיסה (סרקו QR או הזינו בקופה)',
    priceLockedLabel: 'שווי נעול במחיר:',
    validUntilPrefix: 'בתוקף עד',
    validUntilSuffix: '· מחיר נעול לשנתיים',
    ctaLabel: 'תיאום ומימוש הטיסה ←',
    printablePassLabel: 'פתיחת כרטיס עלייה למטוס להדפסה',
    qrAttachedHint: 'קובץ QR מצורף · לחצו לפתיחת השובר',
    preferLaterLead: 'מעדיפים להזמין מאוחר יותר? היכנסו אל',
    preferLaterMid: 'בחרו את',
    preferLaterTail: 'והזינו את הקוד בשדה קוד שובר / קופון:',
    orderRefLabel: 'מספר הזמנה:',
    venueFooter: VENUE_HE,
    subjectDirect: (s) => `שובר מתנה לטיסה בבואינג 737 MAX מאת ${s}`,
    subjectPrint: (d) => `שובר הטיסה שלכם להדפסה ב-SimDream (${d} דק׳)`,
    receiptSubject: (d, r) => `אישור משלוח: שובר טיסה (${d} דק׳) נשלח אל ${r}`,
    receiptHeading: 'שובר הטיסה נשלח בהצלחה',
    receiptHi: (s) => `שלום ${s},`,
    receiptSentPrefix: 'שובר הטיסה הונפק ונשלח אל',
    receiptSentMid: 'עבור',
    receiptCodeLabel: 'קוד השובר:',
    receiptValidLabel: 'בתוקף עד:',
  },
  ru: {
    locale: 'ru',
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • ТЕЛЬ-АВИВ',
    headingPrefix: 'Подарочный полёт —',
    headerSubline: 'Кабина Boeing 737 MAX 1:1 · Лицензированный пилот-инструктор · До 2 гостей бесплатно',
    passengerLabel: 'Командир рейса:',
    giftFromLabel: 'От кого:',
    defaultRecipient: 'Командир',
    defaultSender: 'Гость SimDream',
    durationUnit: 'мин',
    directLinkLabel: 'Прямая ссылка:',
    qrAlt: (code) => `QR-код подарочного сертификата ${code}`,
    quoteOpen: '«', quoteClose: '»', textQuoteOpen: '«', textQuoteClose: '»',
    packageTitles: {
      'pkg-discovery-30': 'Первый полёт (30 мин)',
      'pkg-captain-60': 'Час за штурвалом (60 мин)',
      'pkg-ultimate-90': 'Испытание командира (90 мин)',
      'pkg-grand-120': 'Большой рейс (120 мин)',
      'pkg-promo-45': 'Дневной полёт · Вс–Вт (45 мин)',
    },
    codeBoxLabel: 'Код сертификата (отсканируйте QR или введите при записи)',
    priceLockedLabel: 'Фиксированная стоимость:',
    validUntilPrefix: 'Действителен до',
    validUntilSuffix: '· Цена зафиксирована на 2 года',
    ctaLabel: 'Выбрать дату полёта →',
    printablePassLabel: 'Открыть посадочный талон для печати',
    qrAttachedHint: 'QR-код во вложении · Открыть талон',
    preferLaterLead: 'Удобнее выбрать дату позже? Зайдите на',
    preferLaterMid: 'откройте программу',
    preferLaterTail: 'а затем введите этот код в поле сертификата:',
    orderRefLabel: 'Номер заказа:',
    venueFooter: 'Лётный центр SimDream • ул. Гершона Шаца, 36, Тель-Авив • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `Вам подарили полёт на Boeing 737 MAX · ${s}`,
    subjectPrint: (d) => `Ваш подарочный посадочный талон SimDream (${d} мин)`,
    receiptSubject: (d, r) => `Подарок доставлен: сертификат SimDream (${d} мин) · ${r}`,
    receiptHeading: 'Ваш подарок доставлен',
    receiptHi: (s) => `Здравствуйте, ${s}!`,
    receiptSentPrefix: 'Ваш подарочный сертификат оформлен и отправлен. Получатель:',
    receiptSentMid: 'программа:',
    receiptCodeLabel: 'Код сертификата:',
    receiptValidLabel: 'Действителен до:',
  },
  fr: {
    locale: 'fr',
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL-AVIV',
    headingPrefix: 'Bon cadeau de vol —',
    headerSubline: 'Cockpit Boeing 737 MAX 1:1 · Pilote breveté · Jusqu’à 2 invités gratuits',
    passengerLabel: 'Passager :',
    giftFromLabel: 'Offert par :',
    defaultRecipient: 'Commandant',
    defaultSender: 'Invité SimDream',
    durationUnit: 'min',
    directLinkLabel: 'Lien direct :',
    qrAlt: (code) => `Scannez pour utiliser le bon cadeau ${code}`,
    quoteOpen: '«\u00a0', quoteClose: '\u00a0»', textQuoteOpen: '« ', textQuoteClose: ' »',
    packageTitles: {
      'pkg-discovery-30': 'Vol Découverte Boeing 737 MAX — 30 minutes',
      'pkg-captain-60': 'Vol Commandant de Bord (60 min)',
      'pkg-ultimate-90': 'Défi des Commandants & Odyssée Multi-Trio (90 min)',
      'pkg-grand-120': 'Grande Odyssée du Commandant (120 min)',
      'pkg-promo-45': 'Offre de journée · Dim–Mar (45 min)',
    },
    codeBoxLabel: 'Code du bon cadeau (scannez le QR ou saisissez-le au paiement)',
    priceLockedLabel: 'Valeur garantie :',
    validUntilPrefix: 'Valable jusqu’au',
    validUntilSuffix: '· Tarif bloqué 2 ans',
    ctaLabel: 'Réserver votre vol →',
    printablePassLabel: 'Ouvrir la carte d’embarquement imprimable',
    qrAttachedHint: 'QR en pièce jointe · Ouvrir la carte',
    preferLaterLead: 'Réserver plus tard ? Rendez-vous sur',
    preferLaterMid: 'sélectionnez',
    preferLaterTail: 'et saisissez ce code dans le champ code cadeau :',
    orderRefLabel: 'Référence commande :',
    venueFooter: 'SimDream Flight Center • 36 rue Gershon Shatz, Tel-Aviv • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `Votre bon cadeau de vol Boeing 737 MAX de la part de ${s}`,
    subjectPrint: (d) => `Votre bon cadeau de vol SimDream imprimable (${d} min)`,
    receiptSubject: (d, r) => `Confirmé : votre bon cadeau SimDream (${d} min) a été envoyé à ${r}`,
    receiptHeading: 'Bon cadeau envoyé',
    receiptHi: (s) => `Bonjour ${s},`,
    receiptSentPrefix: 'Votre bon cadeau a été émis et envoyé à',
    receiptSentMid: 'pour',
    receiptCodeLabel: 'Code du bon :',
    receiptValidLabel: 'Valable jusqu’au :',
  },
  ar: {
    locale: 'ar',
    dir: 'rtl',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • تل أبيب',
    headingPrefix: 'قسيمة هدية لرحلة طيران —',
    headerSubline: 'قمرة بوينغ 737 MAX بمقياس 1:1 · طيار مرخص عامل · حتى مرافقين مجاناً',
    passengerLabel: 'المستفيد:',
    giftFromLabel: 'هدية من:',
    defaultRecipient: 'الكابتن',
    defaultSender: 'ضيف SimDream',
    durationUnit: 'دقيقة',
    directLinkLabel: 'الرابط المباشر:',
    qrAlt: (code) => `امسح لاستخدام قسيمة الهدية ${code}`,
    quoteOpen: '«', quoteClose: '»', textQuoteOpen: '«', textQuoteClose: '»',
    packageTitles: {
      'pkg-discovery-30': 'رحلة استكشاف بوينغ 737 MAX — 30 دقيقة',
      'pkg-captain-60': 'رحلة قيادة القبطان (60 دقيقة)',
      'pkg-ultimate-90': 'تحدي القباطنة ومغامرة الثلاثيات العالمية (90 دقيقة)',
      'pkg-grand-120': 'ملحمة القبطان الكبرى (120 دقيقة)',
      'pkg-promo-45': 'عرض النهار · الأحد–الثلاثاء (45 دقيقة)',
    },
    codeBoxLabel: 'رمز القسيمة (امسح رمز QR أو أدخله عند الحجز)',
    priceLockedLabel: 'القيمة المثبتة:',
    validUntilPrefix: 'صالح حتى',
    validUntilSuffix: '· السعر مثبت لمدة سنتين',
    ctaLabel: 'احجز واستخدم قسيمتك ←',
    printablePassLabel: 'فتح بطاقة الصعود القابلة للطباعة',
    qrAttachedHint: 'ملف QR مرفق · اضغط لفتح القسيمة',
    preferLaterLead: 'تفضّل الحجز لاحقاً؟ تفضّل بزيارة',
    preferLaterMid: 'واختر',
    preferLaterTail: 'ثم أدخل هذا الرمز في خانة رمز الهدية أو الكوبون:',
    orderRefLabel: 'مرجع الطلب:',
    venueFooter: 'SimDream Flight Center • شارع غرشون شاتس 36، تل أبيب • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `قسيمة هدية رحلة بوينغ 737 MAX من ${s}`,
    subjectPrint: (d) => `قسيمة رحلة SimDream القابلة للطباعة (${d} دقيقة)`,
    receiptSubject: (d, r) => `تم التأكيد: إرسال قسيمة SimDream (${d} دقيقة) إلى ${r}`,
    receiptHeading: 'تم تسليم القسيمة',
    receiptHi: (s) => `مرحباً ${s}،`,
    receiptSentPrefix: 'تم إصدار قسيمة الرحلة وإرسالها إلى',
    receiptSentMid: 'لباقة',
    receiptCodeLabel: 'رمز القسيمة:',
    receiptValidLabel: 'صالح حتى:',
  },
  es: {
    locale: 'es',
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Certificado regalo de vuelo —',
    headerSubline: 'Cabina Boeing 737 MAX 1:1 · Piloto instructor con licencia · Hasta 2 acompañantes gratis',
    passengerLabel: 'Pasajero:',
    giftFromLabel: 'Regalo de:',
    defaultRecipient: 'Comandante',
    defaultSender: 'Invitado de SimDream',
    durationUnit: 'min',
    directLinkLabel: 'Enlace directo:',
    qrAlt: (code) => `Escanea para canjear el certificado ${code}`,
    quoteOpen: '«', quoteClose: '»', textQuoteOpen: '"', textQuoteClose: '"',
    packageTitles: {
      'pkg-discovery-30': 'Vuelo de Descubrimiento — Boeing 737 (30 min)',
      'pkg-captain-60': 'Vuelo de Mando del Comandante (60 min)',
      'pkg-ultimate-90': 'Desafío de Comandantes y Odisea Multi-Trío (90 min)',
      'pkg-grand-120': 'Gran Odisea del Comandante (120 min)',
      'pkg-promo-45': 'Especial de día · Dom–Mar (45 min)',
    },
    codeBoxLabel: 'Código del certificado (escanea el QR o ingrésalo al reservar)',
    priceLockedLabel: 'Valor garantizado:',
    validUntilPrefix: 'Válido hasta',
    validUntilSuffix: '· Precio bloqueado 2 años',
    ctaLabel: 'Reservar y canjear vuelo →',
    printablePassLabel: 'Abrir tarjeta de embarque imprimible',
    qrAttachedHint: 'QR adjunto · Abrir tarjeta',
    preferLaterLead: '¿Prefieres reservar después? Visita',
    preferLaterMid: 'selecciona',
    preferLaterTail: 'e introduce este código en el campo de código regalo:',
    orderRefLabel: 'Referencia de pedido:',
    venueFooter: 'SimDream Flight Center • Calle Gershon Shatz 36, Tel Aviv • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `Tu certificado regalo de vuelo Boeing 737 MAX de ${s}`,
    subjectPrint: (d) => `Tu certificado regalo imprimible de SimDream (${d} min)`,
    receiptSubject: (d, r) => `Confirmado: tu certificado SimDream (${d} min) se envió a ${r}`,
    receiptHeading: 'Certificado entregado',
    receiptHi: (s) => `Hola ${s},`,
    receiptSentPrefix: 'Tu certificado regalo se ha emitido y enviado a',
    receiptSentMid: 'para',
    receiptCodeLabel: 'Código del certificado:',
    receiptValidLabel: 'Válido hasta:',
  },
  de: {
    locale: 'de',
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Flug-Geschenkgutschein —',
    headerSubline: '1:1 Boeing 737 MAX Cockpit · Lizenzierter Pilot · Bis zu 2 Begleiter frei',
    passengerLabel: 'Passagier:',
    giftFromLabel: 'Geschenk von:',
    defaultRecipient: 'Kapitän',
    defaultSender: 'SimDream-Gast',
    durationUnit: 'Min.',
    directLinkLabel: 'Direktlink:',
    qrAlt: (code) => `QR-Code scannen, um Gutschein ${code} einzulösen`,
    quoteOpen: '„', quoteClose: '“', textQuoteOpen: '„', textQuoteClose: '“',
    packageTitles: {
      'pkg-discovery-30': 'Entdeckerflug — Boeing 737 (30 Min.)',
      'pkg-captain-60': 'Captain’s Command Flug (60 Min.)',
      'pkg-ultimate-90': 'Captains’ Challenge & Multi-Trio Odyssee (90 Min.)',
      'pkg-grand-120': 'Große Kapitäns-Odyssee (120 Min.)',
      'pkg-promo-45': 'Tagesangebot · So–Di (45 Min.)',
    },
    codeBoxLabel: 'Gutscheincode (QR-Code scannen oder beim Buchen eingeben)',
    priceLockedLabel: 'Preisgarantierter Wert:',
    validUntilPrefix: 'Gültig bis',
    validUntilSuffix: '· 2 Jahre Preisgarantie',
    ctaLabel: 'Flug buchen & einlösen →',
    printablePassLabel: 'Druckbare Bordkarte öffnen',
    qrAttachedHint: 'QR-PNG im Anhang · Bordkarte öffnen',
    preferLaterLead: 'Später buchen? Besuchen Sie',
    preferLaterMid: 'wählen Sie',
    preferLaterTail: 'und geben Sie diesen Code im Gutscheinfeld ein:',
    orderRefLabel: 'Bestellnummer:',
    venueFooter: 'SimDream Flight Center • Gershon Shatz St 36, Tel Aviv • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `Ihr Boeing-737-MAX-Fluggutschein von ${s}`,
    subjectPrint: (d) => `Ihr druckbarer SimDream-Fluggutschein (${d} Min.)`,
    receiptSubject: (d, r) => `Bestätigt: Ihr ${d}-Min.-SimDream-Gutschein wurde an ${r} gesendet`,
    receiptHeading: 'Gutschein zugestellt',
    receiptHi: (s) => `Hallo ${s},`,
    receiptSentPrefix: 'Ihr Fluggutschein wurde ausgestellt und gesendet an',
    receiptSentMid: 'für',
    receiptCodeLabel: 'Gutscheincode:',
    receiptValidLabel: 'Gültig bis:',
  },
};

export function resolveGiftCertEmailCopy(language?: string): GiftCertEmailCopy {
  const key = language?.trim().toLowerCase() as Language | undefined;
  return (key && key in GIFT_CERT_EMAIL_COPY ? GIFT_CERT_EMAIL_COPY[key] : GIFT_CERT_EMAIL_COPY.en);
}

export function resolveGiftCertPackageTitle(packageId: string, language?: string, fallback?: string): string {
  const copy = resolveGiftCertEmailCopy(language);
  return copy.packageTitles[packageId] ?? fallback ?? packageId;
}
