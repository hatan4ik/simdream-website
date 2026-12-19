/**
 * Public Ground School data facade.
 *
 * Keeps `GROUND_SCHOOL_COURSES`, `GROUND_SCHOOL_TUITION_ILS`, `GROUND_SCHOOL_COPY`,
 * `groundSchoolCopy()`, and the PPL/IFR/CPL curriculum registries accessible from one
 * stable entry point. Client UI components consume `'ground-school'` via
 * `useNamespaceCopy` + `GROUND_SCHOOL_COPY_HE` so the 6 non-Hebrew locales stay out
 * of `.wix-worker/worker.js`.
 */
export type { GroundSchoolCourseId, GroundSchoolModality, GroundSchoolOfferingId, GroundSchoolPathway } from '@/types';
export {
  GROUND_SCHOOL_ACADEMIC_HOURS,
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_DURATION_WEEKS,
  GROUND_SCHOOL_INSTRUCTOR,
  GROUND_SCHOOL_OFFERING_IDS,
  GROUND_SCHOOL_ORAL_PREP,
  GROUND_SCHOOL_TUITION_ILS,
  getGroundSchoolOfferingTuitionIls,
} from '@/lib/ground-school/constants';
export {
  GROUND_SCHOOL_CURRICULA,
  GROUND_SCHOOL_LESSONS,
  type GroundSchoolLesson,
  type GroundSchoolTopicCategory,
} from '@/lib/ground-school/curriculum';
export {
  GROUND_SCHOOL_FAA_REFERENCES,
  GROUND_SCHOOL_READING_ASSIGNMENTS,
  GROUND_SCHOOL_READING_PLANS,
} from '@/lib/ground-school/materials';
export { GROUND_SCHOOL_COPY, groundSchoolCopy, type GroundSchoolCopy } from '@/lib/ground-school/copy';
