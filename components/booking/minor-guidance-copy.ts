import type { Language } from '@/lib/i18n/languages';
import { compareCivil, daysInMonth, parseIsoDate } from '@/lib/discounts/birthday/civil-date';

export interface MinorGuidanceCopy {
  preContactNotice: string;
  minorAccompanimentReminder: string;
}

export const MINOR_GUIDANCE_COPY: Readonly<Record<Language, MinorGuidanceCopy>> = {
  he: {
    preContactNotice: 'פרטי איש הקשר להזמנה מיועדים למבוגר מעל גיל 18 (הורה או אפוטרופוס בעת הזמנה עבור קטין בגילאי 10–17). טייסים בגילאי 10–15 מחויבים בליווי מבוגר (18+) ב-SimDream.',
    minorAccompanimentReminder: 'טייסים בגילאי 10–15 חייבים בליווי הורה או מבוגר אחראי (18+) במקום במהלך הפעילות.',
  },
  en: {
    preContactNotice: 'Please enter contact details for an adult aged 18+ (parent or guardian if booking for a minor ages 10–17). Pilots ages 10–15 require an accompanying adult (18+) at SimDream.',
    minorAccompanimentReminder: 'Pilots ages 10–15 must be accompanied by a parent or responsible adult (18+) during the session.',
  },
  ru: {
    preContactNotice: 'Укажите контакты взрослого старше 18 лет (родителя или опекуна при бронировании для подростка 10–17 лет). Для пилотов 10–15 лет обязательно сопровождение взрослого (18+) в SimDream.',
    minorAccompanimentReminder: 'Пилотам 10–15 лет обязательно присутствие родителя или сопровождающего взрослого (18+) во время сеанса.',
  },
  fr: {
    preContactNotice: 'Renseignez les coordonnées d’un adulte de 18 ans ou plus (parent ou tuteur pour un mineur de 10 à 17 ans). Les pilotes de 10 à 15 ans doivent être accompagnés d’un adulte (18+) chez SimDream.',
    minorAccompanimentReminder: 'Les pilotes de 10 à 15 ans doivent être accompagnés d’un parent ou d’un adulte responsable (18+) pendant la séance.',
  },
  ar: {
    preContactNotice: 'يرجى إدخال بيانات شخص بالغ بعمر 18+ (ولي الأمر أو الوصي عند الحجز لقاصر بعمر 10–17). يُشترط مرافقة شخص بالغ (18+) للطيارين بعمر 10–15 في SimDream.',
    minorAccompanimentReminder: 'يجب مرافقة الطيارين بعمر 10–15 من قِبل أحد الوالدين أو شخص بالغ مسؤول (18+) طوال الجلسة.',
  },
  es: {
    preContactNotice: 'Indica los datos de un adulto mayor de 18 años (madre, padre o tutor si reservas para un menor de 10–17 años). Los pilotos de 10–15 años requieren un adulto acompañante (18+) en SimDream.',
    minorAccompanimentReminder: 'Los pilotos de 10–15 años deben asistir acompañados por una madre, padre o adulto responsable (18+) durante la sesión.',
  },
  de: {
    preContactNotice: 'Bitte geben Sie die Kontaktdaten einer volljährigen Person (18+) an (Elternteil/Erziehungsberechtigte bei Buchung für 10–17-Jährige). Pilotinnen und Piloten von 10–15 Jahren benötigen eine volljährige Begleitperson (18+) bei SimDream.',
    minorAccompanimentReminder: 'Pilotinnen und Piloten von 10–15 Jahren müssen während der Sitzung von einem Elternteil oder einer volljährigen Begleitperson (18+) begleitet werden.',
  },
};

/**
 * Computes exact whole years of age on `flightDate` (YYYY-MM-DD), handling Feb 29 as Feb 28 in
 * common years. Returns null if either date is missing or invalid.
 */
export function computePilotAgeYears(birthDate: string, flightDate: string): number | null {
  const birth = parseIsoDate(birthDate);
  const flight = parseIsoDate(flightDate);
  if (!birth || !flight) return null;
  const birthdayInFlightYear = {
    year: flight.year,
    month: birth.month,
    day: Math.min(birth.day, daysInMonth(flight.year, birth.month)),
  };
  const beforeBirthday = compareCivil(flight, birthdayInFlightYear) < 0;
  return flight.year - birth.year - (beforeBirthday ? 1 : 0);
}
