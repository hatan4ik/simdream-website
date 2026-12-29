import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { FREE_RESCHEDULE_NOTICE_HOURS } from '@/lib/legal/policy-constants';

const MAX_GUESTS = FACILITY_INFO.requirements.maxJumpseatGuests;
const ARRIVE_EARLY = FACILITY_INFO.requirements.arriveEarlyMinutes;
const LATE_THRESHOLD = FACILITY_INFO.requirements.lateThresholdMinutes;
const FREE_RESCHEDULE_H = FREE_RESCHEDULE_NOTICE_HOURS;

export const CHECKOUT_OPS_REMINDER: Record<Language, string> = {
  he: `הגעה ${ARRIVE_EARLY} דק׳ מראש · איחור מעל ${LATE_THRESHOLD} דק׳ עלול לקצר טיסה ללא החזר · שינוי מועד חינם עד ${FREE_RESCHEDULE_H} שעות · עד ${MAX_GUESTS} אורחים חינם`,
  en: `Arrive ${ARRIVE_EARLY} min early · >${LATE_THRESHOLD} min late may shorten flight without refund · Free reschedule up to ${FREE_RESCHEDULE_H}h prior · Up to ${MAX_GUESTS} free guests`,
  ru: `Прибытие за ${ARRIVE_EARLY} мин · опоздание более ${LATE_THRESHOLD} мин может сократить время в кабине без возврата оплаты · бесплатный перенос не позднее чем за ${FREE_RESCHEDULE_H} ч · до ${MAX_GUESTS} гостей бесплатно`,
  fr: `Arrivée ${ARRIVE_EARLY} min avant · retard >${LATE_THRESHOLD} min pouvant réduire le vol sans remboursement · report gratuit jusqu’à ${FREE_RESCHEDULE_H} h · jusqu’à ${MAX_GUESTS} invités gratuits`,
  ar: `الوصول قبل ${ARRIVE_EARLY} دقائق · التأخير لأكثر من ${LATE_THRESHOLD} دقائق قد يقلّص الرحلة دون استرداد · إعادة جدولة مجانية قبل ${FREE_RESCHEDULE_H} ساعة · حتى ${MAX_GUESTS} ضيوف مجاناً`,
  es: `Llega ${ARRIVE_EARLY} min antes · >${LATE_THRESHOLD} min de retraso puede acortar el vuelo sin reembolso · cambio gratis hasta ${FREE_RESCHEDULE_H} h antes · hasta ${MAX_GUESTS} acompañantes gratis`,
  de: `${ARRIVE_EARLY} Min. vorher ankommen · >${LATE_THRESHOLD} Min. Verspätung kann Flugzeit ohne Erstattung verkürzen · kostenlose Umbuchung bis ${FREE_RESCHEDULE_H} Std. · bis zu ${MAX_GUESTS} Gäste gratis`,
};
