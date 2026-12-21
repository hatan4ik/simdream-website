import type { Language } from '@/lib/i18n/languages';

interface GiftCertEmailCopy {
  dir: 'rtl' | 'ltr';
  headerKicker: string;
  headingPrefix: string;
  headerSubline: string;
  passengerLabel: string;
  giftFromLabel: string;
  codeBoxLabel: string;
  priceLockedLabel: string;
  validUntilPrefix: string;
  validUntilSuffix: string;
  ctaLabel: string;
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
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Flight Gift Certificate —',
    headerSubline: '1:1 Boeing 737 MAX Cockpit · Active Airline Captain · Up to 2 Free Jumpseats',
    passengerLabel: 'Passenger:',
    giftFromLabel: 'Gift From:',
    codeBoxLabel: 'Gift Certificate Code (Scan QR or Enter at Checkout)',
    priceLockedLabel: 'Price-locked value:',
    validUntilPrefix: 'Valid until',
    validUntilSuffix: '· Price-locked for 2 years',
    ctaLabel: 'Book & Redeem Your Flight →',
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
    dir: 'rtl',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • תל אביב',
    headingPrefix: 'שובר מתנה לטיסה —',
    headerSubline: 'תא טייס 1:1 בואינג 737 MAX · קברניט חברת תעופה פעיל · עד 2 מלווים בחינם',
    passengerLabel: 'נוסע/ת:',
    giftFromLabel: 'מתנה מאת:',
    codeBoxLabel: 'קוד שובר הטיסה (סרקו QR או הזינו בקופה)',
    priceLockedLabel: 'שווי נעול במחיר:',
    validUntilPrefix: 'בתוקף עד',
    validUntilSuffix: '· מחיר נעול לשנתיים',
    ctaLabel: 'תיאום ומימוש הטיסה ←',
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
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • ТЕЛЬ-АВИВ',
    headingPrefix: 'Подарочный сертификат на полёт —',
    headerSubline: 'Кабина Boeing 737 MAX 1:1 · Действующий командир · До 2 гостей бесплатно',
    passengerLabel: 'Пилот:',
    giftFromLabel: 'Подарок от:',
    codeBoxLabel: 'Код сертификата (отсканируйте QR или введите при оформлении)',
    priceLockedLabel: 'Зафиксированная стоимость:',
    validUntilPrefix: 'Действителен до',
    validUntilSuffix: '· Цена фиксирована на 2 года',
    ctaLabel: 'Забронировать полёт →',
    preferLaterLead: 'Хотите выбрать дату позже? Перейдите на',
    preferLaterMid: 'выберите',
    preferLaterTail: 'и введите этот код в поле промокода/сертификата:',
    orderRefLabel: 'Номер заказа:',
    venueFooter: 'SimDream Flight Center • ул. Гершона Шаца, 36, Тель-Авив • 055-507-1307 • simdream.co.il',
    subjectDirect: (s) => `Ваш подарочный сертификат на полёт Boeing 737 MAX — от отправителя: ${s}`,
    subjectPrint: (d) => `Ваш сертификат SimDream для печати (${d} мин)`,
    receiptSubject: (d, r) => `Подтверждено: сертификат SimDream (${d} мин) отправлен получателю ${r}`,
    receiptHeading: 'Сертификат доставлен',
    receiptHi: (s) => `Здравствуйте, ${s}!`,
    receiptSentPrefix: 'Ваш сертификат оформлен и отправлен получателю',
    receiptSentMid: 'на программу',
    receiptCodeLabel: 'Код сертификата:',
    receiptValidLabel: 'Действителен до:',
  },
  fr: {
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL-AVIV',
    headingPrefix: 'Bon cadeau de vol —',
    headerSubline: 'Cockpit Boeing 737 MAX 1:1 · Commandant de ligne · Jusqu’à 2 invités gratuits',
    passengerLabel: 'Passager :',
    giftFromLabel: 'Offert par :',
    codeBoxLabel: 'Code du bon cadeau (scannez le QR ou saisissez-le au paiement)',
    priceLockedLabel: 'Valeur garantie :',
    validUntilPrefix: 'Valable jusqu’au',
    validUntilSuffix: '· Tarif bloqué 2 ans',
    ctaLabel: 'Réserver votre vol →',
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
    dir: 'rtl',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • تل أبيب',
    headingPrefix: 'قسيمة هدية لرحلة طيران —',
    headerSubline: 'قمرة بوينغ 737 MAX بمقياس 1:1 · قبطان خطوط جوية عامل · حتى مرافقين مجاناً',
    passengerLabel: 'المستفيد:',
    giftFromLabel: 'هدية من:',
    codeBoxLabel: 'رمز القسيمة (امسح رمز QR أو أدخله عند الحجز)',
    priceLockedLabel: 'القيمة المثبتة:',
    validUntilPrefix: 'صالح حتى',
    validUntilSuffix: '· السعر مثبت لمدة سنتين',
    ctaLabel: 'احجز واستخدم قسيمتك ←',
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
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Certificado regalo de vuelo —',
    headerSubline: 'Cabina Boeing 737 MAX 1:1 · Comandante en activo · Hasta 2 acompañantes gratis',
    passengerLabel: 'Pasajero:',
    giftFromLabel: 'Regalo de:',
    codeBoxLabel: 'Código del certificado (escanea el QR o ingrésalo al reservar)',
    priceLockedLabel: 'Valor garantizado:',
    validUntilPrefix: 'Válido hasta',
    validUntilSuffix: '· Precio bloqueado 2 años',
    ctaLabel: 'Reservar y canjear vuelo →',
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
    dir: 'ltr',
    headerKicker: 'SIMDREAM • BOEING 737 MAX • TEL AVIV',
    headingPrefix: 'Flug-Geschenkgutschein —',
    headerSubline: '1:1 Boeing 737 MAX Cockpit · Aktiver Linienflugkapitän · Bis zu 2 Begleiter frei',
    passengerLabel: 'Passagier:',
    giftFromLabel: 'Geschenk von:',
    codeBoxLabel: 'Gutscheincode (QR-Code scannen oder beim Buchen eingeben)',
    priceLockedLabel: 'Preisgarantierter Wert:',
    validUntilPrefix: 'Gültig bis',
    validUntilSuffix: '· 2 Jahre Preisgarantie',
    ctaLabel: 'Flug buchen & einlösen →',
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
