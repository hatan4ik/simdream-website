import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  GROUND_SCHOOL_COURSE_IDS,
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_INSTRUCTOR,
  GROUND_SCHOOL_ORAL_PREP,
} from '@/lib/ground-school/constants';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { GroundSchoolCourseId } from '@/types';
import { HE_GROUND_SCHOOL_META, HE_PAGE_NODES_COPY as HE } from './page-structured-data-he';
import { RU_GROUND_SCHOOL_META, RU_PAGE_NODES_COPY as RU } from './page-structured-data-ru';
import { siteUrl } from './site-routes';

const LOCAL_BUSINESS_REF = { '@id': `${FACILITY_INFO.primaryDomain}/#localbusiness` } as const;
const ALL_LANGUAGE_CODES = [...LANGUAGE_CODES];

const GROUND_SCHOOL_COURSE_META: Record<
  GroundSchoolCourseId,
  { name: string; educationalLevel: string; describe: (weeks: number, hours: number) => string }
> = {
  ppl: {
    name: 'FAA Private Pilot Ground School (PPL)',
    educationalLevel: 'Private Pilot',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Private Pilot (14 CFR Part 61) theory & oral preparation program taught live in Tel Aviv, online, or hybrid.`,
  },
  ifr: {
    name: 'FAA Instrument Rating Ground School (IFR)',
    educationalLevel: 'Instrument Rating',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Instrument Rating theory program covering IFR charts, holding, approaches, weather, and oral readiness.`,
  },
  cpl: {
    name: 'FAA Commercial Pilot Ground School (CPL)',
    educationalLevel: 'Commercial Pilot',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Commercial Pilot ground theory program covering complex systems, commercial regulations, and performance.`,
  },
};

function buildCourseListItem(
  position: number,
  course: { id: string; name: string; description: string; courseCode: string; educationalLevel: string; hours: number; courseMode: string[]; tuitionIls: number; offerUrl: string },
) {
  return {
    '@type': 'ListItem',
    position,
    item: {
      '@type': 'Course',
      '@id': course.id,
      name: course.name,
      description: course.description,
      courseCode: course.courseCode,
      educationalLevel: course.educationalLevel,
      inLanguage: ALL_LANGUAGE_CODES,
      timeRequired: `PT${course.hours}H`,
      provider: LOCAL_BUSINESS_REF,
      hasCourseInstance: {
        '@type': 'CourseInstance',
        courseMode: course.courseMode,
        courseWorkload: `PT${course.hours}H`,
        instructor: { '@type': 'Person', name: GROUND_SCHOOL_INSTRUCTOR.name, jobTitle: GROUND_SCHOOL_INSTRUCTOR.credentials },
      },
      offers: { '@type': 'Offer', price: String(course.tuitionIls), priceCurrency: 'ILS', availability: 'https://schema.org/InStock', url: course.offerUrl },
    },
  };
}

export function buildGroundSchoolCoursesNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const isHe = language === 'he';
  const coursePageUrl = siteUrl(baseUrl, localizeInternalHref('/ground-school', language));
  const oral = GROUND_SCHOOL_ORAL_PREP;
  const courseMeta = isRu ? RU_GROUND_SCHOOL_META : isHe ? HE_GROUND_SCHOOL_META : GROUND_SCHOOL_COURSE_META;
  const items = [
    ...GROUND_SCHOOL_COURSE_IDS.map((courseId, index) => {
      const meta = GROUND_SCHOOL_COURSES[courseId];
      const copy = courseMeta[courseId];
      return buildCourseListItem(index + 1, {
        id: `${coursePageUrl}#course-${courseId}`,
        name: copy.name,
        description: copy.describe(meta.durationWeeks, meta.academicHours),
        courseCode: meta.examCode,
        educationalLevel: copy.educationalLevel,
        hours: meta.academicHours,
        courseMode: ['onsite', 'online', 'blended'],
        tuitionIls: meta.tuitionIls,
        offerUrl: coursePageUrl,
      });
    }),
    buildCourseListItem(GROUND_SCHOOL_COURSE_IDS.length + 1, {
      id: `${coursePageUrl}#course-${oral.id}`,
      name: isRu ? RU.oralPrepName : isHe ? HE.oralPrepName : 'FAA Private Pilot Oral Exam Preparation (1-on-1)',
      description: isRu
        ? RU.oralPrepDesc(oral.totalHours, oral.sessionCount, oral.hoursPerSession, oral.acsCode)
        : isHe
          ? HE.oralPrepDesc(oral.totalHours, oral.sessionCount, oral.hoursPerSession, oral.acsCode)
          : `${oral.totalHours}-hour (${oral.sessionCount} × ${oral.hoursPerSession}-hour) 1-on-1 FAA Private Pilot checkride oral exam coaching mapped to ${oral.acsCode}, live online or in Tel Aviv.`,
      courseCode: oral.acsCode,
      educationalLevel: isRu ? RU.oralPrepLevel : isHe ? HE.oralPrepLevel : 'Private Pilot',
      hours: oral.totalHours,
      courseMode: ['onsite', 'online'],
      tuitionIls: oral.tuitionIls,
      offerUrl: `${coursePageUrl}#oral-exam-prep`,
    }),
  ];
  return {
    '@type': 'ItemList',
    '@id': `${coursePageUrl}#courses`,
    name: isRu ? RU.groundSchoolListName : isHe ? HE.groundSchoolListName : 'SimDream FAA Ground School Courses (PPL, IFR, CPL & Private Pilot Oral Exam Prep)',
    inLanguage: ALL_LANGUAGE_CODES,
    itemListElement: items,
  };
}
