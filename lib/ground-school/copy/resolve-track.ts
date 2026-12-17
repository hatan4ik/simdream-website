import type { GroundSchoolCourseId } from '@/types';
import type { GroundSchoolCopy } from './types';

/**
 * Projects a localized GroundSchoolCopy dictionary onto the selected course
 * track (`ppl`, `ifr`, or `cpl`) without duplicating shared copy across bundles.
 */
export function resolveGroundSchoolCopy(copy: GroundSchoolCopy, courseId: GroundSchoolCourseId): GroundSchoolCopy {
  if (courseId === 'ppl') return copy;
  const track = copy.advancedTracks[courseId];
  return {
    ...copy,
    heroBadge: track.heroBadge,
    heroTitle: track.heroTitle,
    heroSubtitle: track.heroSubtitle,
    heroSecondaryCta: track.heroSecondaryCta,
    stats: {
      ...copy.stats,
      durationValue: track.durationValue,
      hoursValue: track.hoursValue,
      tuitionNote: track.tuitionNote,
    },
    learnBadge: track.learnBadge,
    learnTitle: track.learnTitle,
    learnSubtitle: track.learnSubtitle,
    learnPillars: track.learnPillars,
    learnMoreNote: track.learnMoreNote,
    syllabusBadge: track.syllabusBadge,
    syllabusTitle: track.syllabusTitle,
    syllabusSubtitle: track.syllabusSubtitle,
    syllabusAllFilter: track.syllabusAllFilter,
    materialsSubtitle: track.materialsSubtitle,
    checkoutTitle: track.checkoutTitle,
    checkoutSubtitle: track.checkoutSubtitle,
    tuitionLabel: track.tuitionLabel,
    tuitionDetail: track.tuitionDetail,
  };
}
