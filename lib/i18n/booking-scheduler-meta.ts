import type { StorefrontAddonCopy, StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { QuickComboPreset } from '@/components/scheduler/StorefrontAddonsSection';
import type { StorefrontExpressCopy } from '@/components/scheduler/storefront-express-copy';
import type { CheckoutExtrasCopy } from '@/lib/booking/client/extras-copy';
import type { HydratedIncludedTrioPickerCopy, IncludedTrioPickerCopy } from '@/lib/booking/client/included-trio-picker-copy';
import type { UpgradePromoCopy } from '@/lib/booking/client/upgrade-promo-copy';
import { BIRTHDAY_DISCOUNT_PERCENT, BIRTHDAY_MIN_PILOT_AGE_YEARS } from '@/lib/discounts/birthday/constants';
import type { BirthdayCheckoutCopy } from '@/lib/discounts/birthday/copy';
import type { BirthdayDateError, BirthdayReason } from '@/lib/discounts/birthday/evaluate';
import type { BookingBlueprintCopy } from '@/lib/i18n/booking-blueprint-copy';
import type { Language } from '@/lib/i18n/languages';
import type { WixSubscriptionBookingCopy } from '@/lib/i18n/wix-subscription-booking-copy';
import type { GuestBenefitsCopy, GuestLoyaltyBenefitKind } from '@/lib/loyalty/guest-benefits-copy';
import { sanitizePackageTitle } from '@/lib/scheduler/mission-calculator';
import type {
  KnownPackageId,
  PackageSelectorIdentity,
  SchedulerStep1Copy,
} from '@/lib/scheduler/package-selector-copy';
import { fillTemplate } from '@/lib/utils';
import {
  resolvePackageFormulaBadge,
  type PackageFormulaBadge,
  type PackageFormulaKey,
} from '@/lib/scheduler/package-formula-meta';
import type { SimulatorPackage } from '@/types';

export type PluralTemplates = Record<Intl.LDMLPluralRule, string>;

interface StorefrontCalendarTemplates {
  departureTitle: string;
  departureSubtitle: string;
  viewWeek: string;
  viewMonth: string;
  previousMonth: string;
  nextMonth: string;
  departureSlots: string;
  selectedWindow: string;
  maxAvailable: string;
  checkNextDay: string;
  noSlots: string;
  noSlotsHint: string;
  tryFlight: string;
  morning: string;
  afternoon: string;
  evening: string;
  upToFit: string;
  packagesAvailable: string;
  openSlotsCount: PluralTemplates;
  jumpToTimes: string;
  jumpToCheckout: string;
  customizeFlight: string;
  chooseTrainingDuration: string;
  reviewFlightDetails: string;
  basePackagePrice: string;
  selectPackageTitle: string;
  edition: string;
  minutes: string;
  noSlotsToday: string;
  selected: string;
  select: string;
}

interface StorefrontAddonTemplates extends Omit<StorefrontAddonCopy, 'removeFromSelectedPlan'> {
  removeFromSelectedPlan: string;
}

interface StorefrontExpressTemplates {
  heroBadgePrimary: string;
  heroBadgeSecondary: string;
  heroSpecsPill: string;
  buyBoxTitle: string;
  vatAndInstructor: string;
  totalFlightLabel: string;
  minutesLong: string;
  minutesCompact: string;
  durationBreakdown: string;
  statusLabel: string;
  statusReady: string;
  statusSelectSlot: string;
  dateLabel: string;
  runwayWindowLabel: string;
  slotTimeUsed: string;
  maxWindow: string;
  selectedManifest: PluralTemplates;
  addonFlightTime: string;
  sessionUpgrade: string;
  removeAddonAria: string;
  expressManifestLegend: string;
  comboBadgeDuration: string;
  percentOff: string;
  comboTotal: string;
  noOpenDurationSlotsToday: string;
  needsDurationMaxSlot: string;
  comboActiveReset: string;
  applyCombo: string;
  plusMinutesLong: string;
  worldTrioRoute: string;
  cockpitModule: string;
  guestExtra: string;
  exceedsSlotWindow: string;
  exceedsSlotWindowAt: string;
  extendsFlightBy: string;
  includedDuringSession: string;
  addedToFlight: string;
  addToFlight: string;
  quickCombos: readonly QuickComboPreset[];
}

interface SchedulerStep1Templates {
  selectDate: string;
  selectMission: string;
  selectProBlock: string;
  selectTime: string;
  viewWeek: string;
  viewMonth: string;
  previousMonth: string;
  nextMonth: string;
  checkNextDay: string;
  morning: string;
  afternoon: string;
  evening: string;
  recommended: string;
  formatAvailableCount: PluralTemplates;
  noSlotsForDuration: string;
  zeroSlotsToday: string;
  tryMission: string;
  guestsIncludedOne: string;
  guestsIncludedMany: string;
  captainIncluded: string;
  missionLockedLabel: string;
  changeFlightLength: string;
  hideFlightLengths: string;
  addMoreUpgradesCta: string;
  includedInTier: string;
  saveBadge: string;
  minutesShort: string;
}

interface BookingBlueprintTemplates {
  whatIncludedBtn: string;
  badge: string;
  missionArch: string;
  duration: string;
  handsOnPic: string;
  handsOnDesc: string;
  takeoffTitle: string;
  takeoffDesc: string;
  worldTitle: string;
  world45: string;
  world60: string;
  world90: string;
  world120: string;
  worldPro: string;
  worldFearOfFlying: string;
  worldBasic: string;
  observersTitle: string;
  observersDescOne: string;
  observersDescMany: string;
  guidanceTitle: string;
  guidanceDesc: string;
  highlightsTitle: string;
  closeBtn: string;
  closeDialogLabel: string;
  selectBtn: string;
}

interface UpgradePromoTemplates {
  promoUpgradeBadge: string;
  percentOffTierBadge: string;
  saveAmount: string;
  maxUpgradesReached: string;
  includedInPromo: string;
  promoUpgradedTitle: string;
  grandOdysseyBanner: string;
  promoBundledNoteOne: string;
  promoBundledNoteMany: string;
  promoFooterBadgeDiscount: string;
  promoFooterBadgeUpgrade: string;
  storefrontAddonsSubtitle: string;
  slotAdjustedNotice: string;
  changeTimeAction: string;
}

/** Pure JSON payload emitted to `public/data/i18n/ns/booking-scheduler/<lang>.json`. */
export interface BookingSchedulerNamespaceCopy {
  calendar: StorefrontCalendarTemplates;
  addons: StorefrontAddonTemplates;
  express: StorefrontExpressTemplates;
  step1: SchedulerStep1Templates;
  packageIdentities: Record<KnownPackageId, PackageSelectorIdentity>;
  formulaBadges: Record<PackageFormulaKey, string>;
  blueprint: BookingBlueprintTemplates;
  upgradePromo: UpgradePromoTemplates;
  extras: CheckoutExtrasCopy;
  wixSubscription: WixSubscriptionBookingCopy;
  guestBenefits: GuestBenefitsCopy;
  birthday: BirthdayCheckoutCopy;
  includedTrios: IncludedTrioPickerCopy;
}

interface HydratedBirthdayCheckoutCopy extends BirthdayCheckoutCopy {
  bannerText: (reason: BirthdayReason, percent?: number) => { title: string; body: string } | null;
  discountLineFor: (percent?: number) => string;
  errorText: (error: BirthdayDateError) => string;
}

export interface HydratedBookingSchedulerCopy {
  calendar: StorefrontCalendarCopy;
  addons: StorefrontAddonCopy;
  express: StorefrontExpressCopy;
  step1: SchedulerStep1Copy;
  getPackageIdentity: (packageId: string, fallbackTitle?: string) => PackageSelectorIdentity;
  getPackageFormulaBadge: (
    durationMinutes: number,
    category: SimulatorPackage['category']
  ) => PackageFormulaBadge;
  blueprint: BookingBlueprintCopy;
  upgradePromo: UpgradePromoCopy;
  extras: CheckoutExtrasCopy;
  wixSubscription: WixSubscriptionBookingCopy;
  guestBenefits: GuestBenefitsCopy;
  birthday: HydratedBirthdayCheckoutCopy;
  includedTrios: HydratedIncludedTrioPickerCopy;
}

const PLURAL_LOCALE: Record<Language, string> = {
  en: 'en',
  he: 'he',
  ru: 'ru',
  fr: 'fr',
  ar: 'ar',
  es: 'es',
  de: 'de',
};
const pluralRulesCache = new Map<Language, Intl.PluralRules>();

function formatPlural(language: Language, count: number, templates: PluralTemplates): string {
  let rules = pluralRulesCache.get(language);
  if (!rules) {
    rules = new Intl.PluralRules(PLURAL_LOCALE[language] ?? 'en');
    pluralRulesCache.set(language, rules);
  }
  const category = rules.select(count);
  const template = templates[category] ?? templates.other;
  return fillTemplate(template, { count });
}

const BENEFIT_KIND_ORDER: readonly GuestLoyaltyBenefitKind[] = ['points', 'vouchers', 'rank_perks'];

export function formatGuestBenefitKindsList(
  benefitKinds: readonly GuestLoyaltyBenefitKind[],
  copy: GuestBenefitsCopy
): string {
  const unique = BENEFIT_KIND_ORDER.filter((kind) => benefitKinds.includes(kind));
  const labels = unique.map((kind) => copy.kinds[kind]);
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]}${copy.listLastSeparator}${labels[1]}`;
  return `${labels.slice(0, -1).join(copy.listSeparator)}${copy.listLastSeparator}${labels[labels.length - 1]}`;
}

export function hydrateBookingSchedulerCopy(
  raw: BookingSchedulerNamespaceCopy,
  language: Language
): HydratedBookingSchedulerCopy {
  const { calendar: c, addons: a, express: e, step1: s, blueprint: b, upgradePromo: u } = raw;
  const openSlotsCount = (count: number) => formatPlural(language, count, c.openSlotsCount);

  return {
    calendar: {
      ...c,
      departureSlots: (date) => fillTemplate(c.departureSlots, { date }),
      maxAvailable: (minutes) => fillTemplate(c.maxAvailable, { minutes }),
      noSlots: (packageTitle, date) => fillTemplate(c.noSlots, { packageTitle, date }),
      tryFlight: (minutes, price) => fillTemplate(c.tryFlight, { minutes, price }),
      upToFit: (minutes) => fillTemplate(c.upToFit, { minutes }),
      packagesAvailable: (date) => fillTemplate(c.packagesAvailable, { date }),
      openSlotsCount,
      minutes: (minutes) => fillTemplate(c.minutes, { minutes }),
      slotsOpenToday: openSlotsCount,
    },
    addons: {
      ...a,
      removeFromSelectedPlan: (addonName) => fillTemplate(a.removeFromSelectedPlan, { addonName }),
    },
    express: {
      ...e,
      minutesLong: (minutes) => fillTemplate(e.minutesLong, { minutes }),
      minutesCompact: (minutes) => fillTemplate(e.minutesCompact, { minutes }),
      durationBreakdown: (base, addons) => fillTemplate(e.durationBreakdown, { base, addons }),
      slotTimeUsed: (minutes) => fillTemplate(e.slotTimeUsed, { minutes }),
      maxWindow: (minutes) => fillTemplate(e.maxWindow, { minutes }),
      selectedManifest: (count) => formatPlural(language, count, e.selectedManifest),
      addonFlightTime: (minutes) => fillTemplate(e.addonFlightTime, { minutes }),
      removeAddonAria: (name) => fillTemplate(e.removeAddonAria, { name }),
      comboBadgeDuration: (badge, minutes) => fillTemplate(e.comboBadgeDuration, { badge, minutes }),
      percentOff: (percent) => fillTemplate(e.percentOff, { percent }),
      comboTotal: (minutes) => fillTemplate(e.comboTotal, { minutes }),
      noOpenDurationSlotsToday: (minutes) => fillTemplate(e.noOpenDurationSlotsToday, { minutes }),
      needsDurationMaxSlot: (needed, max) => fillTemplate(e.needsDurationMaxSlot, { needed, max }),
      applyCombo: (price) => fillTemplate(e.applyCombo, { price }),
      plusMinutesLong: (minutes) => fillTemplate(e.plusMinutesLong, { minutes }),
      exceedsSlotWindow: (max, startTime) =>
        startTime
          ? fillTemplate(e.exceedsSlotWindowAt, { max, startTime })
          : fillTemplate(e.exceedsSlotWindow, { max }),
      extendsFlightBy: (minutes) => fillTemplate(e.extendsFlightBy, { minutes }),
    },
    step1: {
      ...s,
      formatAvailableCount: (count) => formatPlural(language, count, s.formatAvailableCount),
      tryMission: (name, minutes) => fillTemplate(s.tryMission, { name, minutes }),
      guestsIncluded: (seats) =>
        seats <= 1 ? s.guestsIncludedOne : fillTemplate(s.guestsIncludedMany, { seats }),
      includedInTier: (minutes) => fillTemplate(s.includedInTier, { minutes }),
      saveBadge: (savings) => fillTemplate(s.saveBadge, { savings }),
      minutesShort: (minutes) => fillTemplate(s.minutesShort, { minutes }),
    },
    getPackageIdentity: (packageId, fallbackTitle) => {
      const hit = raw.packageIdentities[packageId as KnownPackageId];
      if (hit) return hit;
      return { name: fallbackTitle ? sanitizePackageTitle(fallbackTitle) : packageId, hook: '' };
    },
    getPackageFormulaBadge: (durationMinutes, category) =>
      resolvePackageFormulaBadge(durationMinutes, category, raw.formulaBadges),
    blueprint: {
      ...b,
      duration: (minutes) => fillTemplate(b.duration, { minutes }),
      handsOnDesc: (minutes) => fillTemplate(b.handsOnDesc, { minutes }),
      observersDesc: (maxGuests) =>
        maxGuests <= 1 ? b.observersDescOne : fillTemplate(b.observersDescMany, { maxGuests }),
      selectBtn: (price) => fillTemplate(b.selectBtn, { price }),
    },
    upgradePromo: {
      ...u,
      promoUpgradeBadge: (minutes) => fillTemplate(u.promoUpgradeBadge, { minutes }),
      percentOffTierBadge: (percent, minutes) => fillTemplate(u.percentOffTierBadge, { percent, minutes }),
      saveAmount: (amount) => fillTemplate(u.saveAmount, { amount }),
      promoUpgradedTitle: (minutes) => fillTemplate(u.promoUpgradedTitle, { minutes }),
      grandOdysseyBanner: (percent) => fillTemplate(u.grandOdysseyBanner, { percent }),
      promoBundledNote: (count, minutes) =>
        fillTemplate(count === 1 ? u.promoBundledNoteOne : u.promoBundledNoteMany, { count, minutes }),
      promoFooterBadge: (minutes, percent) =>
        fillTemplate(percent >= 15 ? u.promoFooterBadgeDiscount : u.promoFooterBadgeUpgrade, {
          minutes,
          percent,
        }),
      slotAdjustedNotice: (fromTime, toTime, minutes) =>
        fillTemplate(u.slotAdjustedNotice, { fromTime, toTime, minutes }),
    },
    extras: raw.extras,
    wixSubscription: raw.wixSubscription,
    guestBenefits: raw.guestBenefits,
    birthday: hydrateBirthdayCopy(raw.birthday),
    includedTrios: {
      ...raw.includedTrios,
      subtitle: (available) => fillTemplate(raw.includedTrios.subtitle, { available }),
      browseCta: (count) => fillTemplate(raw.includedTrios.browseCta, { count }),
      requires90Hint: (count) => fillTemplate(raw.includedTrios.requires90Hint, { count }),
    },
  };
}

function hydrateBirthdayCopy(raw: BirthdayCheckoutCopy): HydratedBirthdayCheckoutCopy {
  const fill = (template: string, percent = BIRTHDAY_DISCOUNT_PERCENT) =>
    fillTemplate(template, { percent, minAge: BIRTHDAY_MIN_PILOT_AGE_YEARS });
  const filled = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, fill(value)])
  ) as unknown as BirthdayCheckoutCopy;

  return {
    ...filled,
    bannerText: (reason, percent) => {
      if (reason === 'same_month') return { title: filled.bannerTitle, body: fill(raw.bannerSameMonth, percent) };
      if (reason === 'grace_before') return { title: filled.bannerTitle, body: fill(raw.bannerGraceBefore, percent) };
      if (reason === 'grace_after') return { title: filled.bannerTitle, body: fill(raw.bannerGraceAfter, percent) };
      return null;
    },
    discountLineFor: (percent) => fill(raw.discountLine, percent),
    errorText: (error) => {
      switch (error) {
        case 'invalid_birth_date':
        case 'invalid_flight_date':
          return filled.invalid;
        case 'birth_date_in_future':
          return filled.future;
        case 'pilot_too_young':
          return filled.tooYoung;
        case 'pilot_too_old':
          return filled.tooOld;
      }
    },
  };
}
