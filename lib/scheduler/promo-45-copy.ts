import type { Language } from '@/lib/i18n/languages';
import { fillTemplate } from '@/lib/utils';

export interface Promo45IneligibleCopy {
  ineligibleBadge: string;
  ineligibleTitle: string;
  ineligibleHint: string;
  jumpToNextPromoDay: (formattedDate: string) => string;
}

interface Promo45IneligibleTemplates {
  ineligibleBadge: string;
  ineligibleTitle: string;
  ineligibleHint: string;
  jumpToNextPromoDay: string;
}

const PROMO_45_INELIGIBLE_TEMPLATES: Readonly<Record<Language, Promo45IneligibleTemplates>> = {
  he: {
    ineligibleBadge: 'א׳–ג׳ בלבד',
    ineligibleTitle: 'מבצע צהריים (45 דק׳) פעיל בימים א׳–ג׳ בין 10:00 ל-18:00 בלבד.',
    ineligibleHint: 'התאריך שנבחר הוא מחוץ לימי המבצע (ד׳–ש׳). דלגו ליום א׳–ג׳ הקרוב כדי לשמור על חבילת ה-45 דק׳, או בחרו משך טיסה זמין לתאריך זה.',
    jumpToNextPromoDay: 'מעבר ליום המבצע הקרוב ({date}) ←',
  },
  en: {
    ineligibleBadge: 'Sun–Tue only',
    ineligibleTitle: 'Daytime Special (45m) runs Sun–Tue, 10:00–18:00 only.',
    ineligibleHint: 'This date is outside the promo days (Wed–Sat). Jump to the next Sun–Tue promo day to keep the 45m special, or choose another available duration for this date.',
    jumpToNextPromoDay: 'Jump to next Sun–Tue promo day ({date}) →',
  },
  ru: {
    ineligibleBadge: 'Только Вс–Вт',
    ineligibleTitle: '«Дневной полёт · 45 мин» действует только Вс–Вт с 10:00 до 18:00.',
    ineligibleHint: 'Выбранная дата не входит в дни спеццены (Ср–Сб). Перейдите к ближайшему дню Вс–Вт, чтобы сохранить этот тариф, или выберите другую длительность на выбранную дату.',
    jumpToNextPromoDay: 'Ближайший день спеццены ({date}) →',
  },
  fr: {
    ineligibleBadge: 'Dim–Mar seul.',
    ineligibleTitle: 'L’Offre Journée (45 min) est proposée uniquement dim.–mar., de 10:00 à 18:00.',
    ineligibleHint: 'Cette date est en dehors des jours de l’offre (mer.–sam.). Passez directement au prochain jour dim.–mar. pour garder le tarif 45 min, ou choisissez une autre durée disponible.',
    jumpToNextPromoDay: 'Aller au prochain jour promo ({date}) →',
  },
  ar: {
    ineligibleBadge: 'الأحد–الثلاثاء فقط',
    ineligibleTitle: 'عرض النهار (45 دقيقة) متاح أيام الأحد–الثلاثاء من 10:00 إلى 18:00 فقط.',
    ineligibleHint: 'هذا التاريخ خارج أيام العرض (الأربعاء–السبت). انتقل مباشرةً إلى أقرب يوم أحد–ثلاثاء للاحتفاظ بعرض 45 دقيقة، أو اختر مدة أخرى متاحة لهذا التاريخ.',
    jumpToNextPromoDay: 'الانتقال إلى يوم العرض التالي ({date}) ←',
  },
  es: {
    ineligibleBadge: 'Solo Dom–Mar',
    ineligibleTitle: 'El Especial de Día (45 min) solo está disponible dom.–mar., de 10:00 a 18:00.',
    ineligibleHint: 'Esta fecha está fuera de los días de promoción (mié.–sáb.). Salta al próximo día dom.–mar. para mantener la oferta de 45 min, o elige otra duración disponible.',
    jumpToNextPromoDay: 'Ir al próximo día de oferta ({date}) →',
  },
  de: {
    ineligibleBadge: 'Nur So–Di',
    ineligibleTitle: 'Das Tages-Special (45 Min.) gilt nur So–Di von 10:00 bis 18:00 Uhr.',
    ineligibleHint: 'Dieses Datum liegt außerhalb der Aktionstage (Mi–Sa). Springen Sie direkt zum nächsten So–Di-Aktionstag, oder wählen Sie eine andere verfügbare Flugdauer.',
    jumpToNextPromoDay: 'Zum nächsten Aktionstag ({date}) →',
  },
};

export function getPromo45IneligibleCopy(language: Language): Promo45IneligibleCopy {
  const templates = PROMO_45_INELIGIBLE_TEMPLATES[language] ?? PROMO_45_INELIGIBLE_TEMPLATES.en;
  return {
    ineligibleBadge: templates.ineligibleBadge,
    ineligibleTitle: templates.ineligibleTitle,
    ineligibleHint: templates.ineligibleHint,
    jumpToNextPromoDay: (date) => fillTemplate(templates.jumpToNextPromoDay, { date }),
  };
}
