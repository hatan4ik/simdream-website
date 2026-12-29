import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { FREE_RESCHEDULE_NOTICE_HOURS } from '@/lib/legal/policy-constants';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';

const MAX_GUESTS = FACILITY_INFO.requirements.maxJumpseatGuests;
const ARRIVE_EARLY = FACILITY_INFO.requirements.arriveEarlyMinutes;
const LATE_THRESHOLD = FACILITY_INFO.requirements.lateThresholdMinutes;
const FREE_RESCHEDULE_H = FREE_RESCHEDULE_NOTICE_HOURS;

export const HERO_TRUST_RATING = {
  score: lastKnownRating.overallRating.toFixed(1),
  count: lastKnownRating.totalReviewsCount,
} as const;

interface HeroMicroTrustCopy {
  googleLabel: string;
  captain: string;
  jumpseats: string;
  noExperience: string;
}

export const HERO_MICRO_TRUST: Record<Language, HeroMicroTrustCopy> = {
  he: {
    googleLabel: 'ביקורות Google',
    captain: 'טייס בעל רישיון 1-על-1',
    jumpseats: `עד ${MAX_GUESTS} אורחים חינם`,
    noExperience: 'ללא צורך בניסיון',
  },
  en: {
    googleLabel: 'Google Reviews',
    captain: 'Licensed Pilot Instructor',
    jumpseats: `${MAX_GUESTS} Free Jumpseats`,
    noExperience: 'No Experience Needed',
  },
  ru: {
    googleLabel: 'отзывов в Google',
    captain: 'Лицензированный пилот-инструктор',
    jumpseats: `До ${MAX_GUESTS} гостей бесплатно`,
    noExperience: 'Опыт не нужен',
  },
  fr: {
    googleLabel: 'avis Google',
    captain: 'Commandant actif 1-à-1',
    jumpseats: `${MAX_GUESTS} invités gratuits`,
    noExperience: 'Sans expérience requise',
  },
  ar: {
    googleLabel: 'تقييمات Google',
    captain: 'طيار مرخص نشط',
    jumpseats: `${MAX_GUESTS} ضيوف مجاناً`,
    noExperience: 'دون خبرة سابقة',
  },
  es: {
    googleLabel: 'reseñas Google',
    captain: 'Capitán en activo',
    jumpseats: `${MAX_GUESTS} acompañantes gratis`,
    noExperience: 'Sin experiencia previa',
  },
  de: {
    googleLabel: 'Google-Bewertungen',
    captain: 'Aktiver Airline-Kapitän',
    jumpseats: `${MAX_GUESTS} Gäste gratis`,
    noExperience: 'Keine Vorkenntnisse nötig',
  },
};

export const CHECKOUT_OPS_REMINDER: Record<Language, string> = {
  he: `הגעה ${ARRIVE_EARLY} דק׳ מראש · איחור מעל ${LATE_THRESHOLD} דק׳ עלול לקצר טיסה ללא החזר · שינוי מועד חינם עד ${FREE_RESCHEDULE_H} שעות · עד ${MAX_GUESTS} אורחים חינם`,
  en: `Arrive ${ARRIVE_EARLY} min early · >${LATE_THRESHOLD} min late may shorten flight without refund · Free reschedule up to ${FREE_RESCHEDULE_H}h prior · Up to ${MAX_GUESTS} free guests`,
  ru: `Прибытие за ${ARRIVE_EARLY} мин · опоздание более ${LATE_THRESHOLD} мин может сократить время в кабине без возврата оплаты · бесплатный перенос не позднее чем за ${FREE_RESCHEDULE_H} ч · до ${MAX_GUESTS} гостей бесплатно`,
  fr: `Arrivée ${ARRIVE_EARLY} min avant · retard >${LATE_THRESHOLD} min pouvant réduire le vol sans remboursement · report gratuit jusqu’à ${FREE_RESCHEDULE_H} h · jusqu’à ${MAX_GUESTS} invités gratuits`,
  ar: `الوصول قبل ${ARRIVE_EARLY} دقائق · التأخير لأكثر من ${LATE_THRESHOLD} دقائق قد يقلّص الرحلة دون استرداد · إعادة جدولة مجانية قبل ${FREE_RESCHEDULE_H} ساعة · حتى ${MAX_GUESTS} ضيوف مجاناً`,
  es: `Llega ${ARRIVE_EARLY} min antes · >${LATE_THRESHOLD} min de retraso puede acortar el vuelo sin reembolso · cambio gratis hasta ${FREE_RESCHEDULE_H} h antes · hasta ${MAX_GUESTS} acompañantes gratis`,
  de: `${ARRIVE_EARLY} Min. vorher ankommen · >${LATE_THRESHOLD} Min. Verspätung kann Flugzeit ohne Erstattung verkürzen · kostenlose Umbuchung bis ${FREE_RESCHEDULE_H} Std. · bis zu ${MAX_GUESTS} Gäste gratis`,
};
