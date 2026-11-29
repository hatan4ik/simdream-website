import type { SupportedLanguage } from '@/lib/i18n/translations';

/**
 * The short readouts on the home page: the two wide route cards and the three steps of "How it
 * works". A readout is a translated label with a value. A value (or label) marked as a code is a
 * designation or a number that reads the same in every language (an aircraft type, a count, a
 * vendor name) and is always shown left-to-right; everything else is copy in the page language.
 *
 * Every fact here is stated elsewhere by the business: the 1:1 Boeing 737 MAX cockpit, the dual
 * Sismo FMS/CDUs and the CPflight MCP in components/pro/pro-copy.ts, the 24,000+ airports and the
 * one-on-one airline-pilot coaching in AGENTS.md section 1, the airlines in AGENTS.md section 2.
 * Nothing here names a certification or a standard: a session grants no licence or type rating.
 */
export interface HomeReadout {
  label: string;
  value: string;
  /** The label is a code (for example "FMS / CDU"): same in every language, left-to-right. */
  labelIsCode?: boolean;
  /** The value is a code: same in every language, left-to-right. */
  valueIsCode?: boolean;
}

export interface HomeTimelineStepCopy {
  /** Where the step happens. */
  tag: string;
  /** When it happens, relative to the flight. */
  phase: string;
}

export interface HomeReadoutsCopy {
  experiences: readonly [HomeReadout, HomeReadout, HomeReadout, HomeReadout];
  pro: readonly [HomeReadout, HomeReadout, HomeReadout, HomeReadout];
  timeline: { phaseLabel: string; steps: readonly [HomeTimelineStepCopy, HomeTimelineStepCopy, HomeTimelineStepCopy] };
}

const AIRCRAFT = 'B737 MAX · LEAP-1B';
const AIRPORTS = '24,000+';
const COCKPIT = '1:1 · B737 MAX';
const FMS_LABEL = 'FMS / CDU';
const FMS = '2 × Sismo';
const AVIONICS = 'CPflight MCP · EFIS';
const AIRLINES = 'EL AL · ARKIA · RYANAIR';

/** Waypoint codes of the three steps; the same in every language. */
export const HOME_TIMELINE_WAYPOINTS = ['WPT-01', 'WPT-02', 'WPT-03'] as const;

interface Words {
  aircraft: string;
  controls: string;
  controlsValue: string;
  airports: string;
  coaching: string;
  coachingValue: string;
  cockpit: string;
  avionics: string;
  airlines: string;
  phase: string;
  steps: readonly [HomeTimelineStepCopy, HomeTimelineStepCopy, HomeTimelineStepCopy];
}

const build = (words: Words): HomeReadoutsCopy => ({
  experiences: [
    { label: words.aircraft, value: AIRCRAFT, valueIsCode: true },
    { label: words.controls, value: words.controlsValue },
    { label: words.airports, value: AIRPORTS, valueIsCode: true },
    { label: words.coaching, value: words.coachingValue },
  ],
  pro: [
    { label: words.cockpit, value: COCKPIT, valueIsCode: true },
    { label: FMS_LABEL, value: FMS, labelIsCode: true, valueIsCode: true },
    { label: words.avionics, value: AVIONICS, valueIsCode: true },
    { label: words.airlines, value: AIRLINES, valueIsCode: true },
  ],
  timeline: { phaseLabel: words.phase, steps: words.steps },
});

export const HOME_READOUTS_COPY: Record<SupportedLanguage, HomeReadoutsCopy> = {
  en: build({
    aircraft: 'Aircraft',
    controls: 'Flight controls',
    controlsValue: '1:1, motorized',
    airports: 'Airports',
    coaching: 'Coaching',
    coachingValue: 'Airline pilot, 1-on-1',
    cockpit: 'Cockpit',
    avionics: 'Avionics',
    airlines: 'Airlines',
    phase: 'Phase',
    steps: [
      { tag: 'Briefing room', phase: 'Pre-flight' },
      { tag: 'Cockpit', phase: 'In command' },
      { tag: 'Debrief', phase: 'After the flight' },
    ],
  }),
  he: build({
    aircraft: 'המטוס',
    controls: 'הגאים',
    controlsValue: '1:1, ממונעים',
    airports: 'שדות תעופה',
    coaching: 'ליווי',
    coachingValue: 'טייס חברת תעופה, 1-על-1',
    cockpit: 'תא הטייס',
    avionics: 'אוויוניקה',
    airlines: 'חברות תעופה',
    phase: 'שלב',
    steps: [
      { tag: 'חדר תדריך', phase: 'לפני הטיסה' },
      { tag: 'תא הטייס', phase: 'בפיקוד' },
      { tag: 'תחקיר', phase: 'אחרי הטיסה' },
    ],
  }),
  ru: build({
    aircraft: 'Самолёт',
    controls: 'Органы управления',
    controlsValue: '1:1, с приводом',
    airports: 'Аэропорты',
    coaching: 'Инструктор',
    coachingValue: 'Пилот авиакомпании, один на один',
    cockpit: 'Кабина',
    avionics: 'Авионика',
    airlines: 'Авиакомпании',
    phase: 'Этап',
    steps: [
      { tag: 'Брифинг', phase: 'Перед полётом' },
      { tag: 'Кабина', phase: 'За штурвалом' },
      { tag: 'Разбор', phase: 'После полёта' },
    ],
  }),
  fr: build({
    aircraft: 'Avion',
    controls: 'Commandes de vol',
    controlsValue: '1:1, motorisées',
    airports: 'Aéroports',
    coaching: 'Coaching',
    coachingValue: 'Pilote de ligne, en tête-à-tête',
    cockpit: 'Cockpit',
    avionics: 'Avionique',
    airlines: 'Compagnies',
    phase: 'Phase',
    steps: [
      { tag: 'Salle de briefing', phase: 'Avant le vol' },
      { tag: 'Cockpit', phase: 'Aux commandes' },
      { tag: 'Débriefing', phase: 'Après le vol' },
    ],
  }),
  ar: build({
    aircraft: 'الطائرة',
    controls: 'أدوات التحكم',
    controlsValue: '1:1، بمحركات',
    airports: 'المطارات',
    coaching: 'المرافقة',
    coachingValue: 'طيار خطوط جوية، فردياً',
    cockpit: 'قمرة القيادة',
    avionics: 'إلكترونيات الطيران',
    airlines: 'شركات الطيران',
    phase: 'المرحلة',
    steps: [
      { tag: 'غرفة التوجيه', phase: 'قبل الرحلة' },
      { tag: 'قمرة القيادة', phase: 'في القيادة' },
      { tag: 'التقييم', phase: 'بعد الرحلة' },
    ],
  }),
  es: build({
    aircraft: 'Avión',
    controls: 'Mandos de vuelo',
    controlsValue: '1:1, motorizados',
    airports: 'Aeropuertos',
    coaching: 'Instrucción',
    coachingValue: 'Piloto de aerolínea, individual',
    cockpit: 'Cabina',
    avionics: 'Aviónica',
    airlines: 'Aerolíneas',
    phase: 'Fase',
    steps: [
      { tag: 'Sala de briefing', phase: 'Antes del vuelo' },
      { tag: 'Cabina', phase: 'Al mando' },
      { tag: 'Debriefing', phase: 'Después del vuelo' },
    ],
  }),
  de: build({
    aircraft: 'Flugzeug',
    controls: 'Steuerung',
    controlsValue: '1:1, motorisiert',
    airports: 'Flughäfen',
    coaching: 'Coaching',
    coachingValue: 'Linienpilot, 1-zu-1',
    cockpit: 'Cockpit',
    avionics: 'Avionik',
    airlines: 'Airlines',
    phase: 'Phase',
    steps: [
      { tag: 'Briefingraum', phase: 'Vor dem Flug' },
      { tag: 'Cockpit', phase: 'Am Steuer' },
      { tag: 'Debriefing', phase: 'Nach dem Flug' },
    ],
  }),
};
