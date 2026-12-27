'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';

const COPY: Record<Language, { before: string; link: string; after: string }> = {
  he: {
    before: 'הפרטים שנמסרים בטופס משמשים אך ורק למענה לפנייתך ולתיאום השירות, בהתאם ל',
    link: 'מדיניות הפרטיות',
    after: '. מסירת הפרטים תלויה ברצונך ובלעדיהם לא נוכל לחזור אליך. לא נשלח אליך דיוור שיווקי ללא הסכמה נפרדת ומפורשת.',
  },
  en: {
    before: 'The details you submit are used solely to reply to your inquiry and coordinate service, under our ',
    link: 'Privacy Policy',
    after: '. Providing them is voluntary, though without them we cannot respond. We never send marketing mailings without separate, explicit opt-in.',
  },
  ru: {
    before: 'Указанные данные используются исключительно для ответа на ваше обращение и согласования услуги согласно ',
    link: 'Политике конфиденциальности',
    after: '. Предоставление данных добровольно, но без них мы не сможем ответить. Маркетинговые рассылки не отправляются без отдельного согласия.',
  },
  fr: {
    before: 'Les informations transmises servent uniquement à répondre à votre demande et à coordonner le service, conformément à notre ',
    link: 'Politique de confidentialité',
    after: '. Leur saisie est volontaire, mais indispensable pour vous recontacter. Aucun envoi marketing n’est effectué sans consentement distinct.',
  },
  ar: {
    before: 'تُستخدم البيانات المقدمة في النموذج حصراً للرد على استفسارك وتنسيق الخدمة وفقاً لـ',
    link: 'سياسة الخصوصية',
    after: '. تقديم البيانات اختياري ولكن بدونها لا يمكننا التواصل معك. لا نرسل رسائل تسويقية دون موافقة منفصلة وصريحة.',
  },
  es: {
    before: 'Los datos enviados se utilizan únicamente para responder a tu consulta y coordinar el servicio, según nuestra ',
    link: 'Política de privacidad',
    after: '. Facilitarlos es voluntario, aunque sin ellos no podremos responder. Nunca enviamos comunicaciones comerciales sin consentimiento expreso separado.',
  },
  de: {
    before: 'Die übermittelten Angaben werden ausschließlich zur Beantwortung Ihrer Anfrage und zur Abstimmung der Leistung gemäß unserer ',
    link: 'Datenschutzerklärung',
    after: ' verwendet. Die Angabe ist freiwillig, aber ohne sie können wir nicht antworten. Werbe-E-Mails senden wir nur mit gesonderter, ausdrücklicher Einwilligung.',
  },
};

/** Short Amendment 13 (§11) collection-point privacy & no-spam notice for lead forms. */
export function LeadFormPrivacyNotice() {
  const { language } = useLanguage();
  const copy = COPY[language] ?? COPY.he;

  return (
    <p className="text-xs leading-relaxed text-slate-400" data-lead-form-privacy>
      {copy.before}
      <Link
        href={localizeInternalHref('/privacy-policy', language)}
        className="text-sky-400 underline underline-offset-2 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
      >
        {copy.link}
      </Link>
      {copy.after}
    </p>
  );
}
