import type { SimulatorPackage } from '@/types';
import type { Language, LocalizedRecord } from '@/lib/i18n/translations';
import {
  resolvePackageFormulaBadge,
  type PackageFormulaBadge,
  type PackageFormulaKey,
} from './package-formula-meta';

export const PACKAGE_FORMULA_COPY: LocalizedRecord<Record<PackageFormulaKey, string>> = {
  en: {
    training: 'Airline Assessment Prep · Raw Data & V1 Failure',
    fear_of_flying: 'Peaceful aviation coaching & graduated exposure',
    30: 'First look at the flight deck · Takeoff & landing',
    45: 'Daytime Special · 2 landings',
    60: 'Takeoff, landing & 1 World Trio (3 airports)',
    90: '2 World Trios & weather challenges · 1–2 pilots',
    120: 'Full 2-Hour Odyssey · 2 Trios & cockpit modules',
    default: 'Boeing 737 MAX Flight Session',
  },
  he: {
    training: 'הכנה למבדקי חברות תעופה · Raw Data ותקלות V1',
    fear_of_flying: 'אימון תעופתי רגוע וחשיפה הדרגתית',
    30: 'היכרות ראשונה עם תא הטייס · המראה ונחיתה',
    45: 'מבצע יום · 2 נחיתות (עד 18:00)',
    60: 'המראה, נחיתה ושלישיית שדות עולמית (3 יעדים)',
    90: '2 שלישיות Trio ואתגרי מזג אוויר · 1–2 טייסים',
    120: 'אודיסיאת שעתיים (כולל תדריך ותחקיר) · עד 2 שלישיות ומודולי קוקפיט',
    default: 'סשן טיסה בבואינג 737 MAX',
  },
  ru: {
    training: 'Отбор в авиакомпанию · Raw Data и отказ на V1',
    fear_of_flying: 'Авиационное сопровождение в вашем ритме',
    30: 'Знакомство с кабиной Boeing 737 MAX · 30 мин',
    45: 'Спеццена днём · 2 посадки',
    60: 'Взлёт, посадка и 1 маршрут «Три аэропорта» (3 аэропорта мира)',
    90: '2 маршрута «Три аэропорта» и сложная погода · 1–2 пилота',
    120: 'Полные 2 часа · до 2 маршрутов «Три аэропорта» и модули кабины',
    default: 'Полётный сеанс Boeing 737 MAX',
  },
  fr: {
    training: 'Sélection compagnie · Raw Data & panne V1',
    fear_of_flying: 'Accompagnement serein · Rythme bienveillant',
    30: 'Première découverte du cockpit · Décollage & atterrissage',
    45: 'Offre journée · 2 atterrissages',
    60: 'Décollage, atterrissage & 1 trio mondial (3 aéroports)',
    90: '2 trios mondiaux & météo avancée · 1–2 pilotes',
    120: 'Odyssée de 2 heures · jusqu’à 2 trios et modules cockpit',
    default: 'Session de vol Boeing 737 MAX',
  },
  ar: {
    training: 'اختبارات شركات الطيران · Raw Data وطوارئ V1',
    fear_of_flying: 'إرشاد طيران هادئ وتعرّض تدريجي',
    30: 'التعرّف الأول على القمرة · إقلاع وهبوط',
    45: 'عرض نهاري · هبوطان كاملان',
    60: 'إقلاع وهبوط وباقة ثلاثية عالمية (3 مطارات)',
    90: 'باقتان ثلاثيتان وتحديات طقس · طيار أو طياران',
    120: 'ملحمة ساعتين كاملة · حتى باقتين ثلاثيتين ووحدات القمرة',
    default: 'جلسة طيران بوينغ 737 MAX',
  },
  es: {
    training: 'Selección aerolínea · Raw Data y fallo V1',
    fear_of_flying: 'Acompañamiento sereno y exposición gradual',
    30: 'Primer contacto con la cabina · Despegue y aterrizaje',
    45: 'Especial de día · 2 aterrizajes',
    60: 'Despegue, aterrizaje y 1 trío mundial (3 aeropuertos)',
    90: '2 tríos mundiales y clima exigente · 1–2 pilotos',
    120: 'Odisea de 2 horas · hasta 2 tríos y módulos de cabina',
    default: 'Sesión de vuelo Boeing 737 MAX',
  },
  de: {
    training: 'Airline-Checkride · Raw Data & V1-Ausfall',
    fear_of_flying: 'Ruhiges Flug-Coaching im eigenen Tempo',
    30: 'Erster Blick ins Cockpit · Start & Landung',
    45: 'Tages-Special · 2 Landungen',
    60: 'Start, Landung & 1 Welt-Trio (3 Flughäfen)',
    90: '2 Welt-Trios & Wetter-Challenges · 1–2 Piloten',
    120: 'Volle 2-Stunden-Odyssee · bis zu 2 Trios & Cockpit-Module',
    default: 'Boeing 737 MAX Flugsession',
  },
};

/** Shared customer-facing package summary used by booking tests and namespace generation. */
export function getPackageFormulaBadge(
  durationMinutes: number,
  category: SimulatorPackage['category'],
  language: Language
): PackageFormulaBadge {
  return resolvePackageFormulaBadge(
    durationMinutes,
    category,
    PACKAGE_FORMULA_COPY[language] ?? PACKAGE_FORMULA_COPY.en
  );
}
