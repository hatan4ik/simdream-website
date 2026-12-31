import type { GroundSchoolCourseId, GroundSchoolOfferingId } from '@/types';
import type { GroundSchoolReferenceTier } from './materials';

/**
 * Authoritative Ground School program facts (Single Source of Truth).
 *
 * Kept separate from 7-locale copy dictionaries so API routes, Wix checkout adapters,
 * and SEO metadata can read prices, durations, and instructor credentials without
 * pulling multi-locale text into the Cloudflare Worker bundle.
 */

interface GroundSchoolCourseMeta {
  id: GroundSchoolCourseId;
  examCode: 'PAR' | 'IRA' | 'CAX';
  referenceTier: GroundSchoolReferenceTier;
  durationWeeks: number;
  academicHours: number;
  lessonCount: number;
  tuitionIls: number;
}

export const GROUND_SCHOOL_COURSE_IDS: readonly GroundSchoolCourseId[] = ['ppl', 'ifr', 'cpl'];
export const GROUND_SCHOOL_OFFERING_IDS: readonly GroundSchoolOfferingId[] = ['ppl', 'ifr', 'cpl', 'ppl-oral'];

export const GROUND_SCHOOL_ORAL_PREP = {
  id: 'ppl-oral',
  acsCode: 'FAA-S-ACS-6C',
  sessionCount: 3,
  hoursPerSession: 2,
  totalHours: 6,
  hourlyRateIls: 500,
  tuitionIls: 3_000,
} as const;

export const GROUND_SCHOOL_COURSES: Readonly<Record<GroundSchoolCourseId, GroundSchoolCourseMeta>> = {
  ppl: {
    id: 'ppl',
    examCode: 'PAR',
    referenceTier: 'private',
    durationWeeks: 8,
    academicHours: 60,
    lessonCount: 16,
    tuitionIls: 5_400,
  },
  ifr: {
    id: 'ifr',
    examCode: 'IRA',
    referenceTier: 'instrument',
    durationWeeks: 6,
    academicHours: 50,
    lessonCount: 12,
    tuitionIls: 4_500,
  },
  cpl: {
    id: 'cpl',
    examCode: 'CAX',
    referenceTier: 'commercial',
    durationWeeks: 4,
    academicHours: 40,
    lessonCount: 8,
    tuitionIls: 3_600,
  },
};

export function getGroundSchoolOfferingTuitionIls(offeringId: GroundSchoolOfferingId): number {
  return offeringId === 'ppl-oral' ? GROUND_SCHOOL_ORAL_PREP.tuitionIls : GROUND_SCHOOL_COURSES[offeringId].tuitionIls;
}

export const GROUND_SCHOOL_TUITION_ILS = GROUND_SCHOOL_COURSES.ppl.tuitionIls;
export const GROUND_SCHOOL_DURATION_WEEKS = GROUND_SCHOOL_COURSES.ppl.durationWeeks;
export const GROUND_SCHOOL_ACADEMIC_HOURS = GROUND_SCHOOL_COURSES.ppl.academicHours;

export const GROUND_SCHOOL_INSTRUCTOR = {
  name: 'Idan Eisenberg',
  credentials: 'CFI / CFII / MEI',
  fullCredentials: 'FAA CPL / IR / CFI / CFII / MEI · HS-125',
  firstTimePassRatePercent: 86,
  photoSrc: '/media/ground-school/idan-eisenberg.webp',
  photoWidth: 1200,
  photoHeight: 900,
} as const;

export const GROUND_SCHOOL_INSTRUCTOR_OLEG = {
  id: 'oleg-kazak',
  name: 'Oleg Kazak',
  credentials: 'Gold Seal CFI / CFII / MEI · ATP',
  fullCredentials: 'FAA ATP · Gold Seal CFI / CFII / MEI · Jet Type-Rated',
  yearsExperience: 10,
  studentsEndorsedMin: 50,
  photoSrc: '/media/ground-school/oleg-kazak.webp',
  photoWidth: 900,
  photoHeight: 900,
} as const;

export const GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS = [GROUND_SCHOOL_INSTRUCTOR_OLEG] as const;
