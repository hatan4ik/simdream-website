import { getProBaseDiscount } from '@/lib/catalog/discount-pitch';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { ROUTE_ORIGIN_PRESETS } from '@/lib/config/facility-info';
import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import { PRO_SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import { GROUND_SCHOOL_COURSES, GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '@/lib/ground-school/constants';
import {
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import { SEO_REGISTRY_FACTS } from '@/lib/seo/locales/types';
import { formatWholeIls } from '@/lib/utils';
import { WORKSHOP_TIERS } from '@/lib/workshops/tiers';

export type PageFaqKey =
  | 'experiences'
  | 'vouchers'
  | 'fearOfFlying'
  | 'groundSchool'
  | 'pro'
  | 'workshops';

export interface PageFaqSectionCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  faqs: readonly { question: string; answer: string }[];
}

export type PageFaqsNamespaceCopy = Record<PageFaqKey, PageFaqSectionCopy>;

function requirePackage(id: string) {
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === id);
  if (!pkg) throw new Error(`Missing package ${id} in page-faqs`);
  return pkg;
}

function requireProTrack(id: string) {
  const track = PRO_SUBSCRIPTION_PASSES_META.find((candidate) => candidate.id === id);
  if (!track) throw new Error(`Missing PRO track ${id} in page-faqs`);
  return track;
}

const PRO_60 = requirePackage('pkg-pro-60');
const PRO_90 = requirePackage('pkg-pro-90');
const PRO_120 = requirePackage('pkg-assessment-prep-120');
const PRO_TRACK_3X90 = requireProTrack('pro-interview-3x90');
const PRO_TRACK_5X60 = requireProTrack('pro-interview-5x60');
const YEHUDIT_PRESET = ROUTE_ORIGIN_PRESETS.find((preset) => preset.id === 'yehudit-lrt');
const HASHALOM_PRESET = ROUTE_ORIGIN_PRESETS.find((preset) => preset.id === 'hashalom-train');

if (!YEHUDIT_PRESET?.walkingMinutes || !HASHALOM_PRESET?.walkingMinutes) {
  throw new Error('Missing walking presets in ROUTE_ORIGIN_PRESETS for page-faqs');
}

/**
 * Registry-derived facts shared across all 7 `page-faqs` locale dictionaries.
 * Zero hand-typed prices, durations, age floors, guest counts, hours, or validity windows.
 */
export const PAGE_FAQ_FACTS = {
  ...SEO_REGISTRY_FACTS,
  pro60Min: PRO_60.durationMinutes,
  pro60Price: formatWholeIls(PRO_60.priceIls),
  pro90Min: PRO_90.durationMinutes,
  pro90Price: formatWholeIls(PRO_90.priceIls),
  pro120Min: PRO_120.durationMinutes,
  pro120Price: formatWholeIls(PRO_120.priceIls),
  proTrack3x90Sessions: PRO_TRACK_3X90.sessions,
  proTrack3x90Min: PRO_TRACK_3X90.sessionMinutes,
  proTrack3x90Price: formatWholeIls(PRO_TRACK_3X90.priceIls),
  proTrack3x90SavePct: getProBaseDiscount(
    PRO_TRACK_3X90.sessions * PRO_TRACK_3X90.sessionMinutes,
    PRO_TRACK_3X90.priceIls
  ).savingsPercent,
  proTrack5x60Sessions: PRO_TRACK_5X60.sessions,
  proTrack5x60Min: PRO_TRACK_5X60.sessionMinutes,
  proTrack5x60Price: formatWholeIls(PRO_TRACK_5X60.priceIls),
  proTrack5x60SavePct: getProBaseDiscount(
    PRO_TRACK_5X60.sessions * PRO_TRACK_5X60.sessionMinutes,
    PRO_TRACK_5X60.priceIls
  ).savingsPercent,
  proTrackHourlyRate: formatWholeIls(
    Math.min(
      Math.round((PRO_TRACK_3X90.priceIls / (PRO_TRACK_3X90.sessions * PRO_TRACK_3X90.sessionMinutes)) * 60),
      Math.round((PRO_TRACK_5X60.priceIls / (PRO_TRACK_5X60.sessions * PRO_TRACK_5X60.sessionMinutes)) * 60)
    )
  ),
  workshopHalfHours: WORKSHOP_TIERS.halfDay.durationHours,
  workshopHalfGuests: WORKSHOP_TIERS.halfDay.maxParticipants,
  workshopHalfPrice: formatWholeIls(WORKSHOP_TIERS.halfDay.priceIls),
  workshopFullHours: WORKSHOP_TIERS.fullDay.durationHours,
  workshopFullGuests: WORKSHOP_TIERS.fullDay.maxParticipants,
  workshopFullPrice: formatWholeIls(WORKSHOP_TIERS.fullDay.priceIls),
  voucherYears: SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
  giftCardYears: MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  worldTrioCount: WORLD_ROUTES_META.length,
  yehuditWalkMin: YEHUDIT_PRESET.walkingMinutes,
  hashalomWalkMin: HASHALOM_PRESET.walkingMinutes,
  gsPplLessons: GROUND_SCHOOL_COURSES.ppl.lessonCount,
  gsIfrLessons: GROUND_SCHOOL_COURSES.ifr.lessonCount,
  gsCplLessons: GROUND_SCHOOL_COURSES.cpl.lessonCount,
  gsPplOralPrice: formatWholeIls(GROUND_SCHOOL_ORAL_PREP.tuitionIls),
  gsPplOralHourlyRate: formatWholeIls(GROUND_SCHOOL_ORAL_PREP.hourlyRateIls),
  gsPplOralHours: GROUND_SCHOOL_ORAL_PREP.totalHours,
  gsPplOralSessions: GROUND_SCHOOL_ORAL_PREP.sessionCount,
  gsPplOralSessionHours: GROUND_SCHOOL_ORAL_PREP.hoursPerSession,
  gsPplOralAcsCode: GROUND_SCHOOL_ORAL_PREP.acsCode,
  gsInstructorName: GROUND_SCHOOL_INSTRUCTOR.name,
  gsInstructorCredentials: GROUND_SCHOOL_INSTRUCTOR.credentials,
} as const;
