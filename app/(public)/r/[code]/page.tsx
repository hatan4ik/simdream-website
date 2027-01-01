import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { BoardingPassCertificate } from '@/components/vouchers/BoardingPassCertificate';
import { PrintableBoardingPassActions } from '@/components/vouchers/PrintableBoardingPassActions';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { checkRateLimitScope } from '@/lib/security/throttle';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';
import { resolveHeadersPublicSiteOrigin } from '@/lib/config/public-site-origin';
import { resolveGiftCertificateRedeemRedirect } from '@/lib/wix/gift-certificate-redeem-route';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Redeem Flight Gift Certificate | SimDream',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

interface RedeemStatusCopy {
  badge: string;
  inactiveTitle: string;
  inactiveBody: string;
  invalidTitle: string;
  invalidBody: string;
  unavailableTitle: string;
  unavailableBody: string;
  retryCta: string;
  throttledTitle: string;
  throttledBody: string;
  codeLabel: string;
  bookCta: string;
  printCta: string;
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
    unavailableTitle: 'אימות השובר אינו זמין כרגע',
    unavailableBody: 'מערכת אימות השוברים עמוסה או שאינה זמינה זמנית. נסו שוב בעוד רגע לפני בחירת מועד טיסה.',
    retryCta: 'נסו שוב',
    throttledTitle: 'יותר מדי ניסיונות בדיקה',
    throttledBody: 'המתינו רגע קצר לפני סריקה נוספת של הקישור, או עברו ישירות להזמנת טיסה והזינו את קוד השובר בקופה.',
    codeLabel: 'קוד שנסרק',
    bookCta: 'להזמנת טיסה באתר',
    printCta: 'הדפסה / שמירה כ-PDF',
    contactCta: 'יצירת קשר עם המוקד',
  },
  en: {
    badge: 'FLIGHT GIFT CERTIFICATE',
    inactiveTitle: 'This Gift Certificate Is No Longer Active',
    inactiveBody:
      'This code has already been redeemed, expired, or canceled. If you believe this is a mistake, contact our team with your order reference.',
    invalidTitle: 'Invalid Redemption Link',
    invalidBody: 'The code in this link is not valid. Check the code on your Boarding Pass email or proceed directly to booking.',
    unavailableTitle: 'Verification Temporarily Unavailable',
    unavailableBody: 'We could not verify this gift certificate right now. Please wait a moment and try again.',
    retryCta: 'Try Again',
    throttledTitle: 'Too Many Redemption Attempts',
    throttledBody: 'Please wait a moment before scanning this link again, or proceed directly to booking and enter your certificate code at checkout.',
    codeLabel: 'Scanned Code',
    bookCta: 'Book a Flight',
    printCta: 'Print / Save PDF',
    contactCta: 'Contact Our Team',
  },
  ru: {
    badge: 'ПОДАРОЧНЫЙ СЕРТИФИКАТ',
    inactiveTitle: 'Сертификат больше не активен',
    inactiveBody:
      'Этот код уже использован, истёк или был отменён. Если вы считаете, что произошла ошибка, свяжитесь с нами и укажите номер заказа.',
    invalidTitle: 'Некорректная ссылка активации',
    invalidBody: 'Код в ссылке указан неверно. Проверьте код в письме с посадочным талоном или перейдите к бронированию.',
    unavailableTitle: 'Проверка временно недоступна',
    unavailableBody: 'Не удалось проверить подарочный сертификат прямо сейчас. Пожалуйста, повторите попытку через минуту.',
    retryCta: 'Повторить попытку',
    throttledTitle: 'Слишком много попыток проверки',
    throttledBody: 'Подождите немного перед повторным сканированием ссылки или перейдите к бронированию и введите код сертификата при оформлении.',
    codeLabel: 'Отсканированный код',
    bookCta: 'Забронировать полёт',
    printCta: 'Печать / Сохранить PDF',
    contactCta: 'Связаться с нами',
  },
  fr: {
    badge: 'CERTIFICAT CADEAU DE VOL',
    inactiveTitle: 'Ce certificat cadeau n’est plus actif',
    inactiveBody:
      'Ce code a déjà été utilisé, a expiré ou a été annulé. En cas de doute, contactez notre équipe avec votre référence de commande.',
    invalidTitle: 'Lien d’utilisation invalide',
    invalidBody: 'Le code contenu dans ce lien est invalide. Vérifiez votre email de carte d’embarquement ou réservez directement.',
    unavailableTitle: 'Vérification temporairement indisponible',
    unavailableBody: 'Nous ne pouvons pas vérifier ce certificat cadeau pour le moment. Veuillez réessayer dans un instant.',
    retryCta: 'Réessayer',
    throttledTitle: 'Trop de tentatives de vérification',
    throttledBody: 'Veuillez patienter un instant avant de scanner à nouveau ce lien, ou réservez directement en saisissant votre code au paiement.',
    codeLabel: 'Code scanné',
    bookCta: 'Réserver un vol',
    printCta: 'Imprimer / Enregistrer en PDF',
    contactCta: 'Nous contacter',
  },
  ar: {
    badge: 'شهادة هدية طيران',
    inactiveTitle: 'شهادة الهدية لم تعد نشطة',
    inactiveBody:
      'تم استخدام هذا الرمز مسبقاً أو انتهت صلاحيته أو تم إلغاؤه. إذا كنتم تعتقدون أن هناك خطأ، تواصلوا معنا مع رقم الطلب.',
    invalidTitle: 'رابط استرداد غير صالح',
    invalidBody: 'الرمز في هذا الرابط غير صالح. تحققوا من الرمز في رسالة بطاقة الصعود أو انتقلوا مباشرة إلى الحجز.',
    unavailableTitle: 'التحقق غير متاح مؤقتاً',
    unavailableBody: 'تعذر التحقق من شهادة الهدية في الوقت الحالي. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
    retryCta: 'أعد المحاولة',
    throttledTitle: 'محاولات تحقق كثيرة جداً',
    throttledBody: 'يرجى الانتظار قليلاً قبل إعادة مسح هذا الرابط، أو الانتقال مباشرةً إلى الحجز وإدخال رمز الشهادة عند الدفع.',
    codeLabel: 'الرمز الممسوح',
    bookCta: 'احجز رحلة',
    printCta: 'طباعة / حفظ كملف PDF',
    contactCta: 'تواصل معنا',
  },
  es: {
    badge: 'CERTIFICADO DE REGALO',
    inactiveTitle: 'Este certificado de regalo ya no está activo',
    inactiveBody:
      'Este código ya fue canjeado, venció o fue cancelado. Si crees que es un error, contáctanos con tu referencia de pedido.',
    invalidTitle: 'Enlace de canje no válido',
    invalidBody: 'El código de este enlace no es válido. Revisa tu tarjeta de embarque o ve directamente a reservar.',
    unavailableTitle: 'Verificación no disponible temporalmente',
    unavailableBody: 'No pudimos verificar este certificado de regalo ahora mismo. Espera un momento y vuelve a intentarlo.',
    retryCta: 'Reintentar',
    throttledTitle: 'Demasiados intentos de verificación',
    throttledBody: 'Espera un momento antes de volver a escanear este enlace, o ve directamente a reservar e introduce tu código al pagar.',
    codeLabel: 'Código escaneado',
    bookCta: 'Reservar un vuelo',
    printCta: 'Imprimir / Guardar PDF',
    contactCta: 'Contactar soporte',
  },
  de: {
    badge: 'FLUG-GESCHENKZERTIFIKAT',
    inactiveTitle: 'Dieses Geschenkzertifikat ist nicht mehr aktiv',
    inactiveBody:
      'Dieser Code wurde bereits eingelöst, ist abgelaufen oder wurde storniert. Bei Fragen melden Sie sich bitte mit Ihrer Bestellnummer bei uns.',
    invalidTitle: 'Ungültiger Einlöse-Link',
    invalidBody: 'Der Code in diesem Link ist ungültig. Prüfen Sie Ihre Bordkarten-E-Mail oder wechseln Sie direkt zur Buchung.',
    unavailableTitle: 'Prüfung vorübergehend nicht verfügbar',
    unavailableBody: 'Dieses Geschenkzertifikat konnte gerade nicht geprüft werden. Bitte versuchen Sie es in einem Moment erneut.',
    retryCta: 'Erneut versuchen',
    throttledTitle: 'Zu viele Einlöseversuche',
    throttledBody: 'Bitte warten Sie einen kurzen Moment, bevor Sie diesen Link erneut scannen, oder buchen Sie direkt und geben Sie den Code an der Kasse ein.',
    codeLabel: 'Gescannter Code',
    bookCta: 'Flug buchen',
    printCta: 'Drucken / Als PDF speichern',
    contactCta: 'Kontakt aufnehmen',
  },
};

function RedeemStatusCard({
  language,
  copy,
  title,
  body,
  scannedCode,
  retryHref,
}: {
  language: Language;
  copy: RedeemStatusCopy;
  title: string;
  body: string;
  scannedCode?: string;
  retryHref?: string;
}) {
  return (
    <div className="min-h-[70dvh] bg-slate-950 py-16 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-mono font-semibold text-amber-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{copy.badge}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{title}</h1>

        {scannedCode && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
            <div className="text-xs font-mono text-slate-400 mb-1">{copy.codeLabel}</div>
            <div className="font-mono text-base font-bold text-white tracking-wider">
              <bdi dir="ltr">{scannedCode}</bdi>
            </div>
          </div>
        )}

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{body}</p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={retryHref ?? localizeInternalHref('/book', language)}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'md')}
          >
            {retryHref ? copy.retryCta : copy.bookCta}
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

export default async function GiftCertificateRedeemPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ view?: string | string[] }>;
}) {
  const { code: rawCode } = await params;
  const sp = searchParams ? await searchParams : {};
  const viewPass = (Array.isArray(sp.view) ? sp.view[0] : sp.view) === 'pass';
  const language = await resolveRequestLanguage();
  const requestHeaders = await headers();
  const rateLimit = await checkRateLimitScope({ headers: requestHeaders }, 'gift-cert-redeem-ip');
  const copy = REDEEM_STATUS_COPY[language];

  if (!rateLimit.allowed) {
    return (
      <RedeemStatusCard
        language={language}
        copy={copy}
        title={copy.throttledTitle}
        body={copy.throttledBody}
      />
    );
  }

  const decoded = (() => {
    try {
      return decodeURIComponent(rawCode);
    } catch {
      return rawCode;
    }
  })();

  const siteOrigin = resolveHeadersPublicSiteOrigin(requestHeaders);
  const resolution = await resolveGiftCertificateRedeemRedirect(decoded, language, { viewPass, siteOrigin });
  if (resolution.action === 'redirect') {
    redirect(resolution.href);
  }

  if (resolution.action === 'pass') {
    const { pass } = resolution;
    const pkg = SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId || entry.slug === pass.packageSlug);
    const activeTierObj = pkg
      ? {
          amount: pass.amountIls,
          label: pass.packageTitle,
          description: pkg.shortDesc ?? pkg.description,
          durationMinutes: pass.durationMinutes,
          popular: Boolean(pkg.featured),
          packageId: pkg.id,
          pkg,
        }
      : undefined;
    return (
      <main className="min-h-[70dvh] bg-slate-950 py-10 sm:py-16 px-4 sm:px-6 print:min-h-0 print:bg-white print:p-0">
        <div className="mx-auto max-w-4xl space-y-6">
          <BoardingPassCertificate
            designId={pass.designId}
            activeAmount={pass.amountIls}
            activeTierObj={activeTierObj}
            recipientName={pass.recipientName}
            senderName={pass.senderName}
            personalMessage=""
            hidePrice={pass.hidePrice}
            code={pass.code}
            qrTargetUrl={pass.qrTargetUrl}
            expiresAtIso={pass.expiresAtIso}
          />
          <PrintableBoardingPassActions
            bookHref={pass.bookHref}
            bookLabel={copy.bookCta}
            printLabel={copy.printCta}
          />
        </div>
      </main>
    );
  }

  const isInactive = resolution.action === 'inactive';
  const isUnavailable = resolution.action === 'unavailable';

  return (
    <RedeemStatusCard
      language={language}
      copy={copy}
      title={isUnavailable ? copy.unavailableTitle : isInactive ? copy.inactiveTitle : copy.invalidTitle}
      body={isUnavailable ? copy.unavailableBody : isInactive ? copy.inactiveBody : copy.invalidBody}
      scannedCode={isInactive || isUnavailable ? resolution.code : undefined}
      retryHref={isUnavailable ? localizeInternalHref(`/r/${encodeURIComponent(resolution.code)}`, language) : undefined}
    />
  );
}
