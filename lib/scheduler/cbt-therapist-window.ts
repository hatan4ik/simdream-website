import type { Language } from '@/lib/i18n/languages';
import { israelLocalToInstant, weekdayOf } from './israel-clock';

/** Minimum advance notice required to schedule a Licensed CBT Therapist Co-Lead. */
const CBT_THERAPIST_MIN_LEAD_HOURS = 72;

/** Therapist co-lead operating window in Israel local time (Sun–Thu, 10:00–20:00). */
const CBT_THERAPIST_FIRST_START_MINUTES = 10 * 60;
const CBT_THERAPIST_LAST_START_MINUTES = 20 * 60;

export const CBT_WINDOW_NOTE: Readonly<Record<Language, string>> = {
  he: `תיאום מטפל/ת CBT זמין בימים א׳–ה׳ 10:00–20:00 · התראה מראש של ${CBT_THERAPIST_MIN_LEAD_HOURS} שעות לפחות`,
  en: `CBT therapist co-lead available Sun–Thu 10:00–20:00 · min. ${CBT_THERAPIST_MIN_LEAD_HOURS}h advance notice`,
  ru: `Сопровождение специалиста по КПТ: Вс–Чт 10:00–20:00 · запись минимум за ${CBT_THERAPIST_MIN_LEAD_HOURS} ч`,
  fr: `Co-animation thérapeute TCC : dim.–jeu. 10:00–20:00 · préavis min. ${CBT_THERAPIST_MIN_LEAD_HOURS} h`,
  ar: `مرافقة معالج CBT متاحة الأحد–الخميس 10:00–20:00 · إشعار مسبق لا يقل عن ${CBT_THERAPIST_MIN_LEAD_HOURS} ساعة`,
  es: `Co-guía con terapeuta TCC: dom.–jue. 10:00–20:00 · aviso mínimo de ${CBT_THERAPIST_MIN_LEAD_HOURS} h`,
  de: `KVT-Therapie-Begleitung: So–Do 10:00–20:00 · mind. ${CBT_THERAPIST_MIN_LEAD_HOURS} Std. Vorlauf`,
};

/**
 * Verifies whether a requested Fear of Flying slot can safely accept the optional
 * Licensed CBT Therapist Co-Lead (`addon-cbt-therapist`, +₪350) without a live
 * Wix therapist resource calendar: Sun–Thu 10:00–20:00 Israel time, >= 72 hours ahead.
 */
export function isWithinCbtTherapistWindow(
  bookingDate: string,
  startTime: string,
  now: Date = new Date()
): boolean {
  const day = weekdayOf(bookingDate);
  if (day === null || day < 0 || day > 4) return false;

  const match = /^(\d{2}):(\d{2})$/.exec(startTime.trim());
  if (!match) return false;
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  if (startMinutes < CBT_THERAPIST_FIRST_START_MINUTES || startMinutes > CBT_THERAPIST_LAST_START_MINUTES) {
    return false;
  }

  const startMs = israelLocalToInstant(bookingDate, startTime.trim()).getTime();
  if (!Number.isFinite(startMs)) return false;
  return startMs - now.getTime() >= CBT_THERAPIST_MIN_LEAD_HOURS * 3_600_000;
}
