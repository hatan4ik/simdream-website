import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import { GROUND_SCHOOL_COURSES } from '@/lib/ground-school/constants';
import { FREE_RESCHEDULE_NOTICE_HOURS } from '@/lib/legal/policy-constants';
import { formatWholeIls } from '@/lib/utils';

export type SeoPageKey =
  | 'home'
  | 'book'
  | 'experiences'
  | 'subscriptions'
  | 'offers'
  | 'crewClub'
  | 'blog'
  | 'about'
  | 'pro'
  | 'groundSchool'
  | 'fearOfFlying'
  | 'workshops'
  | 'vouchers'
  | 'contact'
  | 'rules'
  | 'privacy'
  | 'accessibility';

interface LocalizedPageSeoEntry {
  title: string;
  description: string;
  keywords: string[];
}

export type LocaleSeoDictionary = Record<SeoPageKey, LocalizedPageSeoEntry>;

function packageById(id: string) {
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === id);
  if (!pkg) throw new Error(`Unknown package ${id} in SEO copy`);
  return pkg;
}

const DISCOVERY_30 = packageById('pkg-discovery-30');
const PROMO_45 = packageById('pkg-promo-45');
const CAPTAIN_60 = packageById('pkg-captain-60');
const ULTIMATE_90 = packageById('pkg-ultimate-90');
const GRAND_120 = packageById('pkg-grand-120');
const FOF_60 = packageById('pkg-fear-of-flying-90');
const CBT_THERAPIST_ADDON = FLIGHT_ADDONS.find((candidate) => candidate.id === 'addon-cbt-therapist');
if (!CBT_THERAPIST_ADDON) throw new Error('Unknown addon addon-cbt-therapist in SEO copy');

const GIFT_CARD_MIN = Math.min(...GIFT_CARD_DESIGNS.map((d) => d.amountIls));
const GIFT_CARD_MAX = Math.max(...GIFT_CARD_DESIGNS.map((d) => d.amountIls));

/**
 * Registry-derived facts shared across all 7 locale SEO metadata files (AGENTS.md §8).
 * Never hand-type prices, hours, age floors, or registration numbers in locale SEO copy.
 */
export const SEO_REGISTRY_FACTS = {
  discovery30Min: DISCOVERY_30.durationMinutes,
  discovery30Price: formatWholeIls(DISCOVERY_30.priceIls),
  promo45Min: PROMO_45.durationMinutes,
  promo45Price: formatWholeIls(PROMO_45.priceIls),
  captain60Min: CAPTAIN_60.durationMinutes,
  captain60Price: formatWholeIls(CAPTAIN_60.priceIls),
  ultimate90Min: ULTIMATE_90.durationMinutes,
  ultimate90Price: formatWholeIls(ULTIMATE_90.priceIls),
  grand120Min: GRAND_120.durationMinutes,
  grand120Price: formatWholeIls(GRAND_120.priceIls),
  fofMin: FOF_60.durationMinutes,
  fofPrice: formatWholeIls(FOF_60.priceIls),
  cbtAddonPrice: formatWholeIls(CBT_THERAPIST_ADDON.priceIls),
  gsPplPrice: formatWholeIls(GROUND_SCHOOL_COURSES.ppl.tuitionIls),
  gsPplWeeks: GROUND_SCHOOL_COURSES.ppl.durationWeeks,
  gsPplHours: GROUND_SCHOOL_COURSES.ppl.academicHours,
  gsIfrPrice: formatWholeIls(GROUND_SCHOOL_COURSES.ifr.tuitionIls),
  gsIfrWeeks: GROUND_SCHOOL_COURSES.ifr.durationWeeks,
  gsIfrHours: GROUND_SCHOOL_COURSES.ifr.academicHours,
  gsCplPrice: formatWholeIls(GROUND_SCHOOL_COURSES.cpl.tuitionIls),
  gsCplWeeks: GROUND_SCHOOL_COURSES.cpl.durationWeeks,
  gsCplHours: GROUND_SCHOOL_COURSES.cpl.academicHours,
  giftCardMin: formatWholeIls(GIFT_CARD_MIN),
  giftCardMax: formatWholeIls(GIFT_CARD_MAX),
  birthday60Percent: BIRTHDAY_60M_DISCOUNT_PERCENT,
  birthdayMaxPercent: BIRTHDAY_DISCOUNT_PERCENT,
  openTime: FACILITY_INFO.hours.sunThu.open,
  closeTime: FACILITY_INFO.hours.sunThu.close,
  sunThuRange: `${FACILITY_INFO.hours.sunThu.open}–${FACILITY_INFO.hours.sunThu.close}`,
  fridayRange: `${FACILITY_INFO.hours.friday.open}–${FACILITY_INFO.hours.friday.close}`,
  saturdayRange: `${FACILITY_INFO.hours.saturday.open}–${FACILITY_INFO.hours.saturday.close}`,
  hoursWindowEn: `Sun–Thu ${FACILITY_INFO.hours.sunThu.open}–${FACILITY_INFO.hours.sunThu.close}, Fri ${FACILITY_INFO.hours.friday.open}–${FACILITY_INFO.hours.friday.close}, Sat ${FACILITY_INFO.hours.saturday.open}–${FACILITY_INFO.hours.saturday.close}`,
  hoursRange: `${FACILITY_INFO.hours.sunThu.open}–${FACILITY_INFO.hours.sunThu.close}`,
  minAge: FACILITY_INFO.requirements.minimumAgeYears,
  adultRange: FACILITY_INFO.requirements.adultSupervisionAgeRange,
  bookingAge: FACILITY_INFO.requirements.minBookingCustomerAgeYears,
  arriveEarlyMin: FACILITY_INFO.requirements.arriveEarlyMinutes,
  maxGuests: FACILITY_INFO.requirements.maxJumpseatGuests,
  freeRescheduleHours: FREE_RESCHEDULE_NOTICE_HOURS,
  streetEn: FACILITY_INFO.address.streetEn,
  streetHe: FACILITY_INFO.address.streetHe,
  phoneDisplay: FACILITY_INFO.contact.phoneDisplay,
  email: FACILITY_INFO.contact.email,
  regNumber: FACILITY_INFO.companyRegistrationNumber,
  legalNameEn: FACILITY_INFO.legalNameEn,
  legalNameHe: FACILITY_INFO.legalNameHe,
} as const;
