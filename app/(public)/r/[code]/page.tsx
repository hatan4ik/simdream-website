import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { checkRateLimitScope } from '@/lib/security/throttle';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';
import { resolveGiftCertificateRedeemRedirect } from '@/lib/wix/gift-certificate-redeem-route';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Redeem Flight Gift Certificate | SimDream',
  robots: { index: false, follow: false },
};

interface RedeemStatusCopy {
  badge: string;
  inactiveTitle: string;
  inactiveBody: string;
  invalidTitle: string;
  invalidBody: string;
  throttledTitle: string;
  throttledBody: string;
  codeLabel: string;
  bookCta: string;
  contactCta: string;
}

const REDEEM_STATUS_COPY: Readonly<Record<Language, RedeemStatusCopy>> = {
  he: {
    badge: 'מימוש שובר טיסה',
    inactiveTitle: 'שובר הטיסה אינו פעיל עוד',
    inactiveBody:
      'קוד זה כבר מומש, פג תוקפו או בוטל. אם לדעתכם מדובר בטעות, צרו איתנו קשר עם מספר ההזמנה ונשמח לבדוק מייד.',
    invalidTitle: 'קישור מימוש לא תקין',
    invalidBody: 'הקוד בקישור אינו תקין. בדקו את קוד השובר במייל שקיבלתם או עברו ישירות להזמנת טיסה.',
    throttledTitle: 'יותר מדי ניסיונות בדיקה',
    throttledBody: 'המתינו רגע קצר לפני סריקה נוספת של הקישור, או עברו ישירות להזמנת טיסה והזינו את קוד השובר בקופה.',
    codeLabel: 'קוד שנסרק',
    bookCta: 'להזמנת טיסה באתר',
    contactCta: 'יצירת קשר עם המוקד',
  },
  en: {
    badge: 'FLIGHT GIFT CERTIFICATE',
    inactiveTitle: 'This Gift Certificate Is No Longer Active',
    inactiveBody:
      'This code has already been redeemed, expired, or cancelled. If you believe this is a mistake, contact our flight desk with your order reference.',
    invalidTitle: 'Invalid Redemption Link',
    invalidBody: 'The code in this link is not valid. Check the code on your Boarding Pass email or proceed directly to booking.',
    throttledTitle: 'Too Many Redemption Attempts',
    throttledBody: 'Please wait a moment before scanning this link again, or proceed directly to booking and enter your certificate code at checkout.',
    codeLabel: 'Scanned Code',
    bookCta: 'Book a Flight',
    contactCta: 'Contact Flight Desk',
  },
  ru: {
    badge: 'ПОДАРОЧНЫЙ СЕРТИФИКАТ',
    inactiveTitle: 'Сертификат больше не активен',
    inactiveBody:
      'Этот код уже использован, истёк или был отменён. Если вы считаете, что произошла ошибка, свяжитесь с нами и укажите номер заказа.',
    invalidTitle: 'Некорректная ссылка активации',
    invalidBody: 'Код в ссылке указан неверно. Проверьте код в письме с посадочным талоном или перейдите к бронированию.',
    throttledTitle: 'Слишком много попыток проверки',
    throttledBody: 'Подождите немного перед повторным сканированием ссылки или перейдите к бронированию и введите код сертификата при оформлении.',
    codeLabel: 'Отсканированный код',
    bookCta: 'Забронировать полёт',
    contactCta: 'Связаться с нами',
  },
  fr: {
    badge: 'CERTIFICAT CADEAU DE VOL',
    inactiveTitle: 'Ce certificat cadeau n’est plus actif',
    inactiveBody:
      'Ce code a déjà été utilisé, a expiré ou a été annulé. En cas de doute, contactez notre équipe avec votre référence de commande.',
    invalidTitle: 'Lien d’utilisation invalide',
    invalidBody: 'Le code contenu dans ce lien est invalide. Vérifiez votre email de carte d’embarquement ou réservez directement.',
    throttledTitle: 'Trop de tentatives de vérification',
    throttledBody: 'Veuillez patienter un instant avant de scanner à nouveau ce lien, ou réservez directement en saisissant votre code au paiement.',
    codeLabel: 'Code scanné',
    bookCta: 'Réserver un vol',
    contactCta: 'Nous contacter',
  },
  ar: {
    badge: 'شهادة هدية طيران',
    inactiveTitle: 'شهادة الهدية لم تعد نشطة',
    inactiveBody:
      'تم استخدام هذا الرمز مسبقاً أو انتهت صلاحيته أو تم إلغاؤه. إذا كنتم تعتقدون أن هناك خطأ، تواصلوا معنا مع رقم الطلب.',
    invalidTitle: 'رابط استرداد غير صالح',
    invalidBody: 'الرمز في هذا الرابط غير صالح. تحققوا من الرمز في رسالة بطاقة الصعود أو انتقلوا مباشرة إلى الحجز.',
    throttledTitle: 'محاولات تحقق كثيرة جداً',
    throttledBody: 'يرجى الانتظار قليلاً قبل إعادة مسح هذا الرابط، أو الانتقال مباشرةً إلى الحجز وإدخال رمز الشهادة عند الدفع.',
    codeLabel: 'الرمز الممسوح',
    bookCta: 'احجز رحلة',
    contactCta: 'تواصل معنا',
  },
  es: {
    badge: 'CERTIFICADO DE REGALO',
    inactiveTitle: 'Este certificado de regalo ya no está activo',
    inactiveBody:
      'Este código ya fue canjeado, venció o fue cancelado. Si crees que es un error, contáctanos con tu referencia de pedido.',
    invalidTitle: 'Enlace de canje no válido',
    invalidBody: 'El código de este enlace no es válido. Revisa tu tarjeta de embarque o ve directamente a reservar.',
    throttledTitle: 'Demasiados intentos de verificación',
    throttledBody: 'Espera un momento antes de volver a escanear este enlace, o ve directamente a reservar e introduce tu código al pagar.',
    codeLabel: 'Código escaneado',
    bookCta: 'Reservar un vuelo',
    contactCta: 'Contactar soporte',
  },
  de: {
    badge: 'FLUG-GESCHENKZERTIFIKAT',
    inactiveTitle: 'Dieses Geschenkzertifikat ist nicht mehr aktiv',
    inactiveBody:
      'Dieser Code wurde bereits eingelöst, ist abgelaufen oder wurde storniert. Bei Fragen melden Sie sich bitte mit Ihrer Bestellnummer bei uns.',
    invalidTitle: 'Ungültiger Einlöse-Link',
    invalidBody: 'Der Code in diesem Link ist ungültig. Prüfen Sie Ihre Bordkarten-E-Mail oder wechseln Sie direkt zur Buchung.',
    throttledTitle: 'Zu viele Einlöseversuche',
    throttledBody: 'Bitte warten Sie einen kurzen Moment, bevor Sie diesen Link erneut scannen, oder buchen Sie direkt und geben Sie den Code an der Kasse ein.',
    codeLabel: 'Gescannter Code',
    bookCta: 'Flug buchen',
    contactCta: 'Kontakt aufnehmen',
  },
};

export default async function GiftCertificateRedeemPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const language = await resolveRequestLanguage();
  const requestHeaders = await headers();
  const rateLimit = await checkRateLimitScope({ headers: requestHeaders }, 'wix-voucher-verify-ip');
  const copy = REDEEM_STATUS_COPY[language];

  if (!rateLimit.allowed) {
    return (
      <div className="min-h-[70dvh] bg-slate-950 py-16 px-4 sm:px-6 flex items-center justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-mono font-semibold text-amber-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {copy.throttledTitle}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {copy.throttledBody}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={localizeInternalHref('/book', language)}
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'md')}
            >
              {copy.bookCta}
            </Link>
            <Link
              href={localizeInternalHref('/contact', language)}
              data-ui-control="button"
              data-button-variant="secondary"
              className={buttonClassName('secondary', 'md')}
            >
              {copy.contactCta}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const decoded = (() => {
    try {
      return decodeURIComponent(rawCode);
    } catch {
      return rawCode;
    }
  })();

  const resolution = await resolveGiftCertificateRedeemRedirect(decoded, language);
  if (resolution.action === 'redirect') {
    redirect(resolution.href);
  }

  const isInactive = resolution.action === 'inactive';

  return (
    <div className="min-h-[70dvh] bg-slate-950 py-16 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-mono font-semibold text-amber-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{copy.badge}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {isInactive ? copy.inactiveTitle : copy.invalidTitle}
        </h1>

        {isInactive && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
            <div className="text-xs font-mono text-slate-400 mb-1">{copy.codeLabel}</div>
            <div className="font-mono text-base font-bold text-white tracking-wider">
              <bdi dir="ltr">{resolution.code}</bdi>
            </div>
          </div>
        )}

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          {isInactive ? copy.inactiveBody : copy.invalidBody}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={localizeInternalHref('/book', language)}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'md')}
          >
            {copy.bookCta}
          </Link>
          <Link
            href={localizeInternalHref('/contact', language)}
            data-ui-control="button"
            data-button-variant="secondary"
            className={buttonClassName('secondary', 'md')}
          >
            {copy.contactCta}
          </Link>
        </div>
      </div>
    </div>
  );
}
