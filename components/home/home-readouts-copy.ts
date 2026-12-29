import type { SupportedLanguage } from '@/lib/i18n/translations';

/**
 * Localized timeline labels for the three steps of "How it works" on the home page.
 */
interface HomeTimelineStepCopy {
  /** Where the step happens. */
  tag: string;
  /** When it happens, relative to the flight. */
  phase: string;
}

export interface HomeReadoutsCopy {
  timeline: {
    phaseLabel: string;
    steps: readonly [HomeTimelineStepCopy, HomeTimelineStepCopy, HomeTimelineStepCopy];
  };
}

export const HOME_READOUTS_COPY: Record<SupportedLanguage, HomeReadoutsCopy> = {
  en: {
    timeline: {
      phaseLabel: 'Phase',
      steps: [
        { tag: 'Briefing room', phase: 'Pre-flight' },
        { tag: 'Cockpit', phase: 'In command' },
        { tag: 'Debrief', phase: 'After the flight' },
      ],
    },
  },
  he: {
    timeline: {
      phaseLabel: 'שלב',
      steps: [
        { tag: 'חדר תדריך', phase: 'לפני הטיסה' },
        { tag: 'תא הטייס', phase: 'בפיקוד' },
        { tag: 'תחקיר', phase: 'אחרי הטיסה' },
      ],
    },
  },
  ru: {
    timeline: {
      phaseLabel: 'Этап',
      steps: [
        { tag: 'Зал брифинга', phase: 'До вылета' },
        { tag: 'Кабина', phase: 'За штурвалом' },
        { tag: 'Разбор полёта', phase: 'После посадки' },
      ],
    },
  },
  fr: {
    timeline: {
      phaseLabel: 'Phase',
      steps: [
        { tag: 'Salle de briefing', phase: 'Avant le vol' },
        { tag: 'Cockpit', phase: 'Aux commandes' },
        { tag: 'Débriefing', phase: 'Après le vol' },
      ],
    },
  },
  ar: {
    timeline: {
      phaseLabel: 'المرحلة',
      steps: [
        { tag: 'غرفة التوجيه', phase: 'قبل الرحلة' },
        { tag: 'قمرة القيادة', phase: 'في القيادة' },
        { tag: 'التقييم', phase: 'بعد الرحلة' },
      ],
    },
  },
  es: {
    timeline: {
      phaseLabel: 'Fase',
      steps: [
        { tag: 'Sala de briefing', phase: 'Antes del vuelo' },
        { tag: 'Cabina', phase: 'Al mando' },
        { tag: 'Debriefing', phase: 'Después del vuelo' },
      ],
    },
  },
  de: {
    timeline: {
      phaseLabel: 'Phase',
      steps: [
        { tag: 'Briefingraum', phase: 'Vor dem Flug' },
        { tag: 'Cockpit', phase: 'Am Steuer' },
        { tag: 'Debriefing', phase: 'Nach dem Flug' },
      ],
    },
  },
};
