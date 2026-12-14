import type { Language, LocalizedRecord } from '@/lib/i18n/translations';
import { GROUND_SCHOOL_COPY_AR } from './ar';
import { GROUND_SCHOOL_COPY_DE } from './de';
import { GROUND_SCHOOL_COPY_EN } from './en';
import { GROUND_SCHOOL_COPY_ES } from './es';
import { GROUND_SCHOOL_COPY_FR } from './fr';
import { GROUND_SCHOOL_COPY_HE } from './he';
import { GROUND_SCHOOL_COPY_RU } from './ru';
import type { GroundSchoolCopy } from './types';

export type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY: LocalizedRecord<GroundSchoolCopy> = {
  en: GROUND_SCHOOL_COPY_EN,
  he: GROUND_SCHOOL_COPY_HE,
  ru: GROUND_SCHOOL_COPY_RU,
  fr: GROUND_SCHOOL_COPY_FR,
  ar: GROUND_SCHOOL_COPY_AR,
  es: GROUND_SCHOOL_COPY_ES,
  de: GROUND_SCHOOL_COPY_DE,
};

export function groundSchoolCopy(language: Language): GroundSchoolCopy {
  return GROUND_SCHOOL_COPY[language] ?? GROUND_SCHOOL_COPY.en;
}
