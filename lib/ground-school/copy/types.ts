import type { GroundSchoolCourseId, GroundSchoolModality, GroundSchoolPathway } from '@/types';
import type { GroundSchoolTopicCategory } from '../curriculum';
import type { GroundSchoolReferenceRole, GroundSchoolReferenceTier } from '../materials';

interface GroundSchoolCourseTabCopy {
  tabLabel: string;
  tabMeta: string;
  tabSummary: string;
}

export interface GroundSchoolInstructorProfileCopy {
  photoAlt: string;
  highlights: Array<{ value: string; label: string }>;
  bioParagraphs: string[];
}

export interface GroundSchoolAdditionalInstructorCopy extends GroundSchoolInstructorProfileCopy {
  id: 'oleg-kazak';
  badge: string;
  role: string;
}

export interface GroundSchoolOralPrepCopy {
  badge: string;
  title: string;
  subtitle: string;
  priceCardLabel: string;
  hourlyRateNote: string;
  sessionsMeta: string;
  deliveryMeta: string;
  primaryCta: string;
  inquiryCta: string;
  sessionsTitle: string;
  sessions: Array<{ sessionTag: string; title: string; description: string }>;
  whyUsTitle: string;
  benefits: Array<{ title: string; description: string }>;
  checkoutOptionLabel: string;
  checkoutTitle: string;
  checkoutSubtitle: string;
  tuitionLabel: string;
  tuitionDetail: string;
  disclosureNote: string;
}

interface GroundSchoolTrackOverrides {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroSecondaryCta: string;
  durationValue: string;
  hoursValue: string;
  tuitionNote: string;
  learnBadge: string;
  learnTitle: string;
  learnSubtitle: string;
  learnPillars: Array<{ weekTag: string; title: string; description: string }>;
  learnMoreNote: string;
  syllabusBadge: string;
  syllabusTitle: string;
  syllabusSubtitle: string;
  syllabusAllFilter: string;
  materialsSubtitle: string;
  checkoutTitle: string;
  checkoutSubtitle: string;
  tuitionLabel: string;
  tuitionDetail: string;
}

export interface GroundSchoolCopy {
  navLabel: string;
  courseSelectorLabel: string;
  courseTabs: Record<GroundSchoolCourseId, GroundSchoolCourseTabCopy>;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroInquiryCta: string;
  stats: {
    durationLabel: string;
    durationValue: string;
    hoursLabel: string;
    hoursValue: string;
    instructorLabel: string;
    instructorRole: string;
    tuitionLabel: string;
    tuitionNote: string;
  };
  whyUsBadge: string;
  whyUsTitle: string;
  whyUsLead: string;
  whyUsPillars: Array<{ title: string; description: string }>;
  overviewBadge: string;
  overviewTitle: string;
  overview: string;
  classroomTitle: string;
  classroomDescription: string;
  instructorCardBadge: string;
  instructorCardDescription: string;
  learnBadge: string;
  learnTitle: string;
  learnSubtitle: string;
  learnPillars: Array<{ weekTag: string; title: string; description: string }>;
  learnMoreNote: string;
  audienceBadge: string;
  audienceTitle: string;
  audienceSubtitle: string;
  audienceItems: Array<{ title: string; description: string }>;
  syllabusBadge: string;
  syllabusTitle: string;
  syllabusSubtitle: string;
  syllabusAllFilter: string;
  syllabusCategoryLabels: Record<GroundSchoolTopicCategory, string>;
  syllabusWeekPrefix: string;
  syllabusHoursUnit: string;
  syllabusTotalLabel: string;
  syllabusTopicCol: string;
  syllabusRefsLabel: string;
  materialsBadge: string;
  materialsTitle: string;
  materialsSubtitle: string;
  materialsReadingLabel: string;
  materialsReferencesTitle: string;
  materialsReferencesSubtitle: string;
  materialsTierLabels: Record<GroundSchoolReferenceTier, string>;
  materialsTierDescriptions: Record<GroundSchoolReferenceTier, string>;
  materialsRoleLabels: Record<GroundSchoolReferenceRole, string>;
  materialsOpenManual: string;
  formatTitle: string;
  formatItems: string[];
  checkoutBadge: string;
  checkoutTitle: string;
  checkoutSubtitle: string;
  tuitionLabel: string;
  tuitionDetail: string;
  checkoutSubmit: string;
  checkoutSubmitting: string;
  checkoutRedirecting: string;
  checkoutError: string;
  invalidPhoneError: string;
  requestBadge: string;
  requestTitle: string;
  requestDescription: string;
  formName: string;
  formEmail: string;
  formPhone: string;
  formPathway: string;
  formModality: string;
  formFocus: string;
  formFocusPlaceholder: string;
  formConsent: string;
  formSubmit: string;
  formSubmitting: string;
  formSuccessTitle: string;
  formSuccessDescription: string;
  formError: string;
  pathwayOptions: Record<GroundSchoolPathway, string>;
  modalityOptions: Record<GroundSchoolModality, string>;
  disclosureTitle: string;
  disclosure: string;
  advancedTracks: Record<'ifr' | 'cpl', GroundSchoolTrackOverrides>;
  oralPrep: GroundSchoolOralPrepCopy;
  instructorProfile: GroundSchoolInstructorProfileCopy;
  additionalInstructors: GroundSchoolAdditionalInstructorCopy[];
}
