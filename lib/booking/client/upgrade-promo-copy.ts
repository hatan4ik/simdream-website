import type { Language } from '@/lib/i18n/translations';

export interface UpgradePromoCopy {
  /** Badge on a mission add-on card showing the tier bump-up when added (e.g. "PROMO UPGRADE → 90m"). */
  promoUpgradeBadge: (minutes: number) => string;
  /** Discount pill when 15%+ off (e.g. "15% OFF → 120m"). */
  percentOffTierBadge: (percent: number, minutes: number) => string;
  /** Compact savings label (e.g. "Save ₪212"). */
  saveAmount: (formattedAmount: string) => string;
  /** Hint on disabled 3rd mission add-on once 2 mission upgrades are selected. */
  maxUpgradesReached: string;
  /** Label for a mission add-on bundled into an active promotional tier upgrade. */
  includedInPromo: string;
  /** Banner title in Order Summary / Buy Box when upgraded to 60m or 90m. */
  promoUpgradedTitle: (minutes: number) => string;
  /** Banner title when upgraded to 120m Grand Odyssey with discount percent. */
  grandOdysseyBanner: (percent: number) => string;
  /** Subtitle under the promo banner noting how many upgrades are bundled. */
  promoBundledNote: (count: number, minutes: number) => string;
  /** Short badge on the sticky footer when promo upgrade is active. */
  promoFooterBadge: (minutes: number, percent: number) => string;
  /** Express shop add-on subtitle noting 30m Cold & Dark and IFR durations. */
  storefrontAddonsSubtitle: string;
  /** Notice shown when switching to an upgraded duration's grid snaps the departure to a nearby start. */
  slotAdjustedNotice: (fromTime: string, toTime: string, minutes: number) => string;
  /** Action label on the adjustment banner to open or return to the departure time picker. */
  changeTimeAction: string;
}

const UPGRADE_PROMO_COPY: Record<Language, UpgradePromoCopy> = {
  en: {
    promoUpgradeBadge: (minutes) => `PROMO UPGRADE → ${minutes}m`,
    percentOffTierBadge: (percent, minutes) => `${percent}% OFF → ${minutes}m`,
    saveAmount: (amount) => `Save ${amount}`,
    maxUpgradesReached: '2 upgrades included in 120m Promo Pack — remove one to swap',
    includedInPromo: 'Included',
    promoUpgradedTitle: (minutes) => `Promotional Upgrade to ${minutes}m Session`,
    grandOdysseyBanner: (percent) => `120m Grand Captain’s Odyssey • ${percent}% OFF`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `1 selected module rolled into your ${minutes}-min session`
        : `${count} selected modules rolled into your ${minutes}-min session`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `${minutes}m Promo • ${percent}% OFF` : `${minutes}m Promo Upgrade`,
    storefrontAddonsSubtitle:
      'Add up to 2 upgrades (World Trio routes, Cold & Dark, or Crosswind Storm) to jump straight to 90m or 120m at a promo rate',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `Departure adjusted from ${fromTime} to ${toTime} to fit your ${minutes}-minute mission schedule.`,
    changeTimeAction: 'Change time',
  },
  he: {
    promoUpgradeBadge: (minutes) => `שדרוג מבצע ← ${minutes} דק׳`,
    percentOffTierBadge: (percent, minutes) => `${percent}% הנחה ← ${minutes} דק׳`,
    saveAmount: (amount) => `חיסכון של ${amount}`,
    maxUpgradesReached: '2 שדרוגים כלולים בחבילת 120 דק׳ במבצע — הסירו אחד להחלפה',
    includedInPromo: 'כלול במבצע',
    promoUpgradedTitle: (minutes) => `שדרוג מבצע לסשן של ${minutes} דקות`,
    grandOdysseyBanner: (percent) => `אודיסיאת 120 דק׳ • ${percent}% הנחה`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `המודול שנבחר כלול במחיר סשן של ${minutes} דקות`
        : `${count} מודולים נבחרים כלולים במחיר סשן של ${minutes} דקות`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `מבצע ${minutes} דק׳ • ${percent}% הנחה` : `שדרוג מבצע ל-${minutes} דק׳`,
    storefrontAddonsSubtitle:
      'בחרו עד 2 שדרוגים (שלישיית שדות עולמית, Cold & Dark או אתגר סופה ורוחות צד) לשדרוג אוטומטי ל-90 או 120 דק׳ במחיר מבצע',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `שעת ההמראה הותאמה מ-${fromTime} ל-${toTime} כדי להתאים ללוח הזמנים של משימת ${minutes} הדקות.`,
    changeTimeAction: 'החלפת שעה',
  },
  ru: {
    promoUpgradeBadge: (minutes) => `СПЕЦЦЕНА → ${minutes} мин`,
    percentOffTierBadge: (percent, minutes) => `−${percent}% → ${minutes} мин`,
    saveAmount: (amount) => `Выгода ${amount}`,
    maxUpgradesReached: 'В пакет 120 мин уже входят 2 модуля — уберите один, чтобы заменить',
    includedInPromo: 'Входит в пакет',
    promoUpgradedTitle: (minutes) => `Выгодный переход на полёт ${minutes} мин`,
    grandOdysseyBanner: (percent) => `Большой рейс 120 мин • −${percent}%`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `Выбранный модуль включён в полёт на ${minutes} мин без доплаты`
        : `Выбранные модули (${count}) включены в полёт на ${minutes} мин без доплаты`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `${minutes} мин • −${percent}%` : `Переход на ${minutes} мин`,
    storefrontAddonsSubtitle:
      'Добавьте до 2 опций (маршрут «Три аэропорта», Cold & Dark или шторм и боковой ветер) — полёт расширится до 90 или 120 мин по спеццене',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `Время вылета сдвинулось с ${fromTime} на ${toTime}, чтобы полёт на ${minutes} мин поместился в расписание.`,
    changeTimeAction: 'Выбрать другое время',
  },
  fr: {
    promoUpgradeBadge: (minutes) => `OFFRE UPGRADE → ${minutes} min`,
    percentOffTierBadge: (percent, minutes) => `-${percent}% → ${minutes} min`,
    saveAmount: (amount) => `Économisez ${amount}`,
    maxUpgradesReached: '2 modules inclus dans le pack promo 120 min — retirez-en un pour changer',
    includedInPromo: 'Inclus',
    promoUpgradedTitle: (minutes) => `Surclassement promo vers session ${minutes} min`,
    grandOdysseyBanner: (percent) => `Grande Odyssée 120 min • -${percent}%`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `Le module choisi est inclus dans votre vol de ${minutes} min`
        : `Les ${count} modules choisis sont inclus dans votre vol de ${minutes} min`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `Promo ${minutes} min • -${percent}%` : `Upgrade promo ${minutes} min`,
    storefrontAddonsSubtitle:
      'Ajoutez jusqu’à 2 modules (Trios mondiaux, Cold & Dark ou défi tempête et vent de travers) pour passer directement à 90 ou 120 min au tarif promo',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `Départ ajusté de ${fromTime} à ${toTime} pour correspondre à la grille de ${minutes} min.`,
    changeTimeAction: 'Changer l’horaire',
  },
  ar: {
    promoUpgradeBadge: (minutes) => `ترقية عرض ← ${minutes} دقيقة`,
    percentOffTierBadge: (percent, minutes) => `خصم ${percent}% ← ${minutes} دقيقة`,
    saveAmount: (amount) => `وفّر ${amount}`,
    maxUpgradesReached: 'ترقيتان مشمولتان في باقة 120 دقيقة الترويجية — أزل واحدة للتبديل',
    includedInPromo: 'مشمول',
    promoUpgradedTitle: (minutes) => `ترقية ترويجية إلى جلسة ${minutes} دقيقة`,
    grandOdysseyBanner: (percent) => `ملحمة 120 دقيقة • خصم ${percent}%`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `تم دمج الوحدة المختارة ضمن جلسة ${minutes} دقيقة دون رسوم إضافية`
        : `تم دمج الوحدات المختارة (${count}) ضمن جلسة ${minutes} دقيقة دون رسوم إضافية`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `عرض ${minutes} د • خصم ${percent}%` : `ترقية عرض ${minutes} د`,
    storefrontAddonsSubtitle:
      'اختر حتى ترقيتين (ثلاثيات المطارات أو Cold & Dark أو تحدي العواصف والرياح الجانبية) للانتقال مباشرة إلى 90 أو 120 دقيقة بسعر العرض',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `تم تعديل وقت الإقلاع من ${fromTime} إلى ${toTime} ليتناسب مع جدول جلسة ${minutes} دقيقة.`,
    changeTimeAction: 'تغيير الوقت',
  },
  es: {
    promoUpgradeBadge: (minutes) => `MEJORA PROMO → ${minutes} min`,
    percentOffTierBadge: (percent, minutes) => `${percent}% DTO → ${minutes} min`,
    saveAmount: (amount) => `Ahorra ${amount}`,
    maxUpgradesReached: '2 mejoras incluidas en el Pack Promo 120m — quita una para cambiar',
    includedInPromo: 'Incluido',
    promoUpgradedTitle: (minutes) => `Mejora promocional a sesión de ${minutes} min`,
    grandOdysseyBanner: (percent) => `Gran Odisea 120m • ${percent}% DTO`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `1 módulo seleccionado incluido en tu sesión de ${minutes} min`
        : `${count} módulos seleccionados incluidos en tu sesión de ${minutes} min`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `Promo ${minutes}m • ${percent}% DTO` : `Mejora promo ${minutes}m`,
    storefrontAddonsSubtitle:
      'Elige hasta 2 mejoras (Tríos mundiales, Cold & Dark o tormenta con viento cruzado) para pasar directamente a 90 o 120 min con precio promocional',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `Salida ajustada de ${fromTime} a ${toTime} para encajar en el horario de ${minutes} min.`,
    changeTimeAction: 'Cambiar hora',
  },
  de: {
    promoUpgradeBadge: (minutes) => `PROMO-UPGRADE → ${minutes} Min.`,
    percentOffTierBadge: (percent, minutes) => `${percent}% RABATT → ${minutes} Min.`,
    saveAmount: (amount) => `${amount} sparen`,
    maxUpgradesReached: '2 Upgrades im 120-Min.-Promo-Paket enthalten — eines entfernen zum Tauschen',
    includedInPromo: 'Inklusive',
    promoUpgradedTitle: (minutes) => `Promo-Upgrade auf ${minutes}-Min.-Session`,
    grandOdysseyBanner: (percent) => `120-Min. Große Odyssee • ${percent}% RABATT`,
    promoBundledNote: (count, minutes) =>
      count === 1
        ? `1 gewähltes Modul in Ihrer ${minutes}-Min.-Session enthalten`
        : `${count} gewählte Module in Ihrer ${minutes}-Min.-Session enthalten`,
    promoFooterBadge: (minutes, percent) =>
      percent >= 15 ? `${minutes} Min. Promo • ${percent}% RABATT` : `${minutes} Min. Promo-Upgrade`,
    storefrontAddonsSubtitle:
      'Wählen Sie bis zu 2 Upgrades (Welt-Trios, Cold & Dark oder Seitenwind-Sturm) für den direkten Wechsel auf 90 oder 120 Min. zum Promo-Preis',
    slotAdjustedNotice: (fromTime, toTime, minutes) =>
      `Startzeit von ${fromTime} auf ${toTime} angepasst, passend zum ${minutes}-Min.-Zeitplan.`,
    changeTimeAction: 'Zeit ändern',
  },
};

export function getUpgradePromoCopy(language: Language): UpgradePromoCopy {
  return UPGRADE_PROMO_COPY[language] || UPGRADE_PROMO_COPY.en;
}
