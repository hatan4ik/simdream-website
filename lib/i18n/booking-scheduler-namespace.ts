import { STOREFRONT_ADDON_COPY, STOREFRONT_CALENDAR_COPY } from '@/components/scheduler/storefront-copy';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { CHECKOUT_EXTRAS_COPY } from '@/lib/booking/client/extras-copy';
import { INCLUDED_TRIO_PICKER_COPY } from '@/lib/booking/client/included-trio-picker-copy';
import { getUpgradePromoCopy } from '@/lib/booking/client/upgrade-promo-copy';
import { BIRTHDAY_CHECKOUT_COPY } from '@/lib/discounts/birthday/copy';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import type { BookingSchedulerNamespaceCopy, PluralTemplates } from '@/lib/i18n/booking-scheduler-meta';
import { LANGUAGES, type Language } from '@/lib/i18n/languages';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import { GUEST_BENEFITS_COPY } from '@/lib/loyalty/guest-benefits-copy';
import { PACKAGE_FORMULA_COPY } from '@/lib/scheduler/package-presentation';
import { PACKAGE_IDENTITIES, SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';

const N1 = 77771;
const N_MANY = 77772;
const N2 = 88882;
const sub1 = (value: string, token: string) => value.replaceAll(String(N1), `{${token}}`);
const sub2 = (value: string, t1: string, t2: string) =>
  value.replaceAll(String(N1), `{${t1}}`).replaceAll(String(N2), `{${t2}}`);

const PLURAL_SAMPLES: Record<Language, Record<Intl.LDMLPluralRule, number>> = {
  en: { zero: 0, one: 1, two: 2, few: 3, many: 5, other: 5 },
  he: { zero: 0, one: 1, two: 2, few: 3, many: 5, other: 5 },
  ru: { zero: 5, one: 21, two: 2, few: 3, many: 5, other: 5 },
  fr: { zero: 0, one: 1, two: 2, few: 3, many: 5, other: 5 },
  ar: { zero: 0, one: 1, two: 2, few: 3, many: 11, other: 100 },
  es: { zero: 0, one: 1, two: 2, few: 3, many: 5, other: 5 },
  de: { zero: 0, one: 1, two: 2, few: 3, many: 5, other: 5 },
};

function extractPlural(language: Language, fn: (n: number) => string): PluralTemplates {
  const samples = PLURAL_SAMPLES[language];
  const sample = (cat: Intl.LDMLPluralRule) => {
    const n = samples[cat];
    return fn(n).replaceAll(String(n), '{count}');
  };
  return {
    zero: sample('zero'),
    one: sample('one'),
    two: sample('two'),
    few: sample('few'),
    many: sample('many'),
    other: sample('other'),
  };
}

function buildBookingSchedulerNamespaceFor(language: Language): BookingSchedulerNamespaceCopy {
  const c = STOREFRONT_CALENDAR_COPY[language];
  const a = STOREFRONT_ADDON_COPY[language];
  const e = STOREFRONT_EXPRESS_COPY[language];
  const s = SCHEDULER_STEP1_COPY[language];
  const b = BOOKING_BLUEPRINT_COPY[language];
  const u = getUpgradePromoCopy(language);

  return {
    calendar: {
      departureTitle: c.departureTitle,
      departureSubtitle: c.departureSubtitle,
      viewWeek: c.viewWeek,
      viewMonth: c.viewMonth,
      previousMonth: c.previousMonth,
      nextMonth: c.nextMonth,
      departureSlots: c.departureSlots('{date}'),
      selectedWindow: c.selectedWindow,
      maxAvailable: sub1(c.maxAvailable(N1), 'minutes'),
      checkNextDay: c.checkNextDay,
      noSlots: c.noSlots('{packageTitle}', '{date}'),
      noSlotsHint: c.noSlotsHint,
      tryFlight: sub1(c.tryFlight(N1, '{price}'), 'minutes'),
      morning: c.morning,
      afternoon: c.afternoon,
      evening: c.evening,
      upToFit: sub1(c.upToFit(N1), 'minutes'),
      packagesAvailable: c.packagesAvailable('{date}'),
      openSlotsCount: extractPlural(language, c.openSlotsCount),
      jumpToTimes: c.jumpToTimes,
      jumpToCheckout: c.jumpToCheckout,
      customizeFlight: c.customizeFlight,
      chooseTrainingDuration: c.chooseTrainingDuration,
      reviewFlightDetails: c.reviewFlightDetails,
      basePackagePrice: c.basePackagePrice,
      selectPackageTitle: c.selectPackageTitle,
      edition: c.edition,
      minutes: sub1(c.minutes(N1), 'minutes'),
      noSlotsToday: c.noSlotsToday,
      selected: c.selected,
      select: c.select,
    },
    addons: {
      ...a,
      removeFromSelectedPlan: a.removeFromSelectedPlan('{addonName}'),
    },
    express: {
      heroBadgePrimary: e.heroBadgePrimary,
      heroBadgeSecondary: e.heroBadgeSecondary,
      heroSpecsPill: e.heroSpecsPill,
      buyBoxTitle: e.buyBoxTitle,
      vatAndInstructor: e.vatAndInstructor,
      totalFlightLabel: e.totalFlightLabel,
      minutesLong: sub1(e.minutesLong(N1), 'minutes'),
      minutesCompact: sub1(e.minutesCompact(N1), 'minutes'),
      durationBreakdown: sub2(e.durationBreakdown(N1, N2), 'base', 'addons'),
      statusLabel: e.statusLabel,
      statusReady: e.statusReady,
      statusSelectSlot: e.statusSelectSlot,
      dateLabel: e.dateLabel,
      runwayWindowLabel: e.runwayWindowLabel,
      slotTimeUsed: sub1(e.slotTimeUsed(N1), 'minutes'),
      maxWindow: sub1(e.maxWindow(N1), 'minutes'),
      selectedManifest: extractPlural(language, e.selectedManifest),
      addonFlightTime: sub1(e.addonFlightTime(N1), 'minutes'),
      sessionUpgrade: e.sessionUpgrade,
      removeAddonAria: e.removeAddonAria('{name}'),
      expressManifestLegend: e.expressManifestLegend,
      comboBadgeDuration: sub1(e.comboBadgeDuration('{badge}', N1), 'minutes'),
      percentOff: sub1(e.percentOff(N1), 'percent'),
      comboTotal: sub1(e.comboTotal(N1), 'minutes'),
      noOpenDurationSlotsToday: sub1(e.noOpenDurationSlotsToday(N1), 'minutes'),
      needsDurationMaxSlot: sub2(e.needsDurationMaxSlot(N1, N2), 'needed', 'max'),
      comboActiveReset: e.comboActiveReset,
      applyCombo: e.applyCombo('{price}'),
      plusMinutesLong: sub1(e.plusMinutesLong(N1), 'minutes'),
      worldTrioRoute: e.worldTrioRoute,
      cockpitModule: e.cockpitModule,
      guestExtra: e.guestExtra,
      exceedsSlotWindow: sub1(e.exceedsSlotWindow(N1), 'max'),
      exceedsSlotWindowAt: sub1(e.exceedsSlotWindow(N1, '{startTime}'), 'max'),
      extendsFlightBy: sub1(e.extendsFlightBy(N1), 'minutes'),
      includedDuringSession: e.includedDuringSession,
      addedToFlight: e.addedToFlight,
      addToFlight: e.addToFlight,
      quickCombos: e.quickCombos,
    },
    step1: {
      selectDate: s.selectDate,
      selectMission: s.selectMission,
      selectProBlock: s.selectProBlock,
      selectTime: s.selectTime,
      viewWeek: s.viewWeek,
      viewMonth: s.viewMonth,
      previousMonth: s.previousMonth,
      nextMonth: s.nextMonth,
      checkNextDay: s.checkNextDay,
      morning: s.morning,
      afternoon: s.afternoon,
      evening: s.evening,
      recommended: s.recommended,
      formatAvailableCount: extractPlural(language, s.formatAvailableCount),
      noSlotsForDuration: s.noSlotsForDuration,
      zeroSlotsToday: s.zeroSlotsToday,
      tryMission: sub1(s.tryMission('{name}', N1), 'minutes'),
      guestsIncludedOne: s.guestsIncluded(1),
      guestsIncludedMany: sub1(s.guestsIncluded(N1), 'seats'),
      captainIncluded: s.captainIncluded,
      missionLockedLabel: s.missionLockedLabel,
      changeFlightLength: s.changeFlightLength,
      hideFlightLengths: s.hideFlightLengths,
      addMoreUpgradesCta: s.addMoreUpgradesCta,
      includedInTier: sub1(s.includedInTier(N1), 'minutes'),
      saveBadge: s.saveBadge('{savings}'),
      minutesShort: sub1(s.minutesShort(N1), 'minutes'),
    },
    packageIdentities: PACKAGE_IDENTITIES[language],
    formulaBadges: PACKAGE_FORMULA_COPY[language] ?? PACKAGE_FORMULA_COPY.en,
    blueprint: {
      whatIncludedBtn: b.whatIncludedBtn,
      badge: b.badge,
      missionArch: b.missionArch,
      duration: sub1(b.duration(N1), 'minutes'),
      handsOnPic: b.handsOnPic,
      handsOnDesc: sub1(b.handsOnDesc(N1), 'minutes'),
      takeoffTitle: b.takeoffTitle,
      takeoffDesc: b.takeoffDesc,
      worldTitle: b.worldTitle,
      world45: b.world45,
      world60: b.world60,
      world90: b.world90,
      world120: b.world120,
      worldPro: b.worldPro,
      worldFearOfFlying: b.worldFearOfFlying,
      worldBasic: b.worldBasic,
      observersTitle: b.observersTitle,
      observersDescOne: b.observersDesc(1),
      observersDescMany: sub1(b.observersDesc(N1), 'maxGuests'),
      guidanceTitle: b.guidanceTitle,
      guidanceDesc: b.guidanceDesc,
      highlightsTitle: b.highlightsTitle,
      closeBtn: b.closeBtn,
      closeDialogLabel: b.closeDialogLabel,
      selectBtn: b.selectBtn('{price}'),
    },
    upgradePromo: {
      promoUpgradeBadge: sub1(u.promoUpgradeBadge(N1), 'minutes'),
      percentOffTierBadge: sub2(u.percentOffTierBadge(N1, N2), 'percent', 'minutes'),
      saveAmount: u.saveAmount('{amount}'),
      maxUpgradesReached: u.maxUpgradesReached,
      includedInPromo: u.includedInPromo,
      promoUpgradedTitle: sub1(u.promoUpgradedTitle(N1), 'minutes'),
      grandOdysseyBanner: sub1(u.grandOdysseyBanner(N1), 'percent'),
      promoBundledNoteOne: sub1(u.promoBundledNote(1, N1), 'minutes'),
      promoBundledNoteMany: u
        .promoBundledNote(N_MANY, N2)
        .replaceAll(String(N_MANY), '{count}')
        .replaceAll(String(N2), '{minutes}'),
      promoFooterBadgeDiscount: sub2(u.promoFooterBadge(N1, N2), 'minutes', 'percent'),
      promoFooterBadgeUpgrade: sub1(u.promoFooterBadge(N1, 10), 'minutes'),
      storefrontAddonsSubtitle: u.storefrontAddonsSubtitle,
      slotAdjustedNotice: sub1(u.slotAdjustedNotice('{fromTime}', '{toTime}', N1), 'minutes'),
      changeTimeAction: u.changeTimeAction,
    },
    extras: CHECKOUT_EXTRAS_COPY[language],
    wixSubscription: WIX_SUBSCRIPTION_BOOKING_COPY[language],
    guestBenefits: GUEST_BENEFITS_COPY[language],
    birthday: BIRTHDAY_CHECKOUT_COPY[language],
    includedTrios: INCLUDED_TRIO_PICKER_COPY[language],
  };
}

export const BOOKING_SCHEDULER_NAMESPACE_COPY: Readonly<Record<Language, BookingSchedulerNamespaceCopy>> =
  Object.fromEntries(
    LANGUAGES.map(({ code }) => [code, buildBookingSchedulerNamespaceFor(code)])
  ) as Readonly<Record<Language, BookingSchedulerNamespaceCopy>>;
