'use client';

import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import type { FlightAddon } from '@/types';
import type { AddonUpgradePreview } from '@/lib/scheduler/mission-upgrade-promo';
import { formatBookingTemplate, getUpgradePromoCopy } from '@/lib/booking/client';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';

const TIER_SOLD_OUT_COPY: Record<Language, (minutes?: number) => string> = {
  en: (m) => (m ? `No open ${m}m slots today` : 'No open slots today'),
  he: (m) => (m ? `אין משבצות פנויות ל-${m} דק׳ היום` : 'אין משבצות פנויות היום'),
  ru: (m) => (m ? `Сегодня нет свободных слотов на ${m} мин` : 'Сегодня нет свободных слотов'),
  fr: (m) => (m ? `Aucun créneau de ${m} min disponible aujourd’hui` : 'Aucun créneau libre aujourd’hui'),
  ar: (m) => (m ? `لا توجد مواعيد متاحة لمدة ${m} دقيقة اليوم` : 'لا توجد مواعيد متاحة اليوم'),
  es: (m) => (m ? `No hay horarios de ${m} min disponibles hoy` : 'No hay horarios disponibles hoy'),
  de: (m) => (m ? `Heute keine freien ${m}-Min.-Slots` : 'Heute keine freien Slots'),
};

interface AddonCardProps {
  /** Unique prefix for the card's element ids (the page's `useId()`). */
  formId: string;
  addon: FlightAddon;
  isChecked: boolean;
  /** Adding it would overflow the selected departure's continuous window. */
  exceedsSlotWindow: boolean;
  /** The slot window has room, but the upgraded duration tier has no open start times today. */
  tierSoldOutToday?: boolean;
  /** True when 2 mission add-ons are already selected and this is an unselected 3rd mission add-on. */
  maxUpgradesReached?: boolean;
  /** Promotional tier upgrade preview computed by `previewAddonUpgrade`. */
  upgradePreview?: AddonUpgradePreview;
  /** True when an active promotional tier bump-up bundles this checked mission add-on. */
  isBundledInActivePromo?: boolean;
  maxSlotMinutes: number;
  /** Start time of the selected departure, for the "does not fit" message. */
  startTime: string;
  onToggle: () => void;
  onInspectTrio?: () => void;
}

/** One cockpit upgrade: its name, price and minutes, promotional upgrade callout, and checkbox. */
export function AddonCard({
  formId,
  addon,
  isChecked,
  exceedsSlotWindow,
  tierSoldOutToday = false,
  maxUpgradesReached = false,
  upgradePreview,
  isBundledInActivePromo = false,
  maxSlotMinutes,
  startTime,
  onToggle,
  onInspectTrio,
}: AddonCardProps) {
  const { t, language } = useLanguage();
  const promoCopy = getUpgradePromoCopy(language);
  const addonMin = addon.durationMinutes || 0;
  const isMissionModule = addonMin > 0;
  const isTierSoldOutToday =
    tierSoldOutToday ||
    (exceedsSlotWindow && Boolean(upgradePreview && upgradePreview.effectiveDurationAfterAdd <= maxSlotMinutes));
  const isDisabled = exceedsSlotWindow || isTierSoldOutToday || maxUpgradesReached;
  const showPromoCallout =
    !isChecked &&
    !isDisabled &&
    isMissionModule &&
    Boolean(upgradePreview?.previewPromo.isPromoActive && upgradePreview.previewPromo.savingsIls > 0);
  const promo = upgradePreview?.previewPromo;

  return (
    <div
      onClick={() => !isDisabled && onToggle()}
      className={`scroll-mb-56 p-5 rounded-xl border transition-colors flex flex-col justify-between ${
        isDisabled
          ? 'border-slate-800/50 bg-slate-950/40 cursor-not-allowed'
          : isChecked
          ? 'border-sky-400 bg-sky-500/10 cursor-pointer'
          : isMissionModule
          ? 'border-sky-500/30 bg-slate-900/80 hover:border-sky-400/60 cursor-pointer'
          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 cursor-pointer'
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <span id={`${formId}-addon-${addon.id}-name`} className="text-base font-semibold text-white leading-snug">
            {addon.name}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {addonMin > 0 && (
              <span className="text-xs font-mono font-semibold tabular-nums text-sky-300 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30">
                +{addonMin} {t.booking.minutesShort}
              </span>
            )}
            {isChecked && isBundledInActivePromo ? (
              <span className="text-xs font-mono font-semibold text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30">
                {promoCopy.includedInPromo}
              </span>
            ) : (
              <span className="text-sm font-mono font-bold tabular-nums text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                <bdi dir="ltr">+{formatCurrency(addon.priceIls)}</bdi>
              </span>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">{addon.description}</p>
        {onInspectTrio && (
          <WorldTrioTrigger addonId={addon.id} onOpen={onInspectTrio} stopPropagation />
        )}
        {showPromoCallout && promo && (
          <div
            data-addon-promo-callout={addon.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-mono"
          >
            <span className="font-semibold text-emerald-400">
              {promo.discountPercent >= 15
                ? promoCopy.percentOffTierBadge(promo.discountPercent, promo.effectiveDurationMinutes)
                : promoCopy.promoUpgradeBadge(promo.effectiveDurationMinutes)}
            </span>
            <span className="flex items-center gap-1.5 tabular-nums">
              <bdi dir="ltr" className="line-through text-slate-400 tabular-nums">
                {formatCurrency(promo.strikeOutAnchorSubtotalIls)}
              </bdi>
              <bdi dir="ltr" className="font-bold text-emerald-400 tabular-nums">
                {formatCurrency(promo.promoSubtotalIls)}
              </bdi>
            </span>
          </div>
        )}
      </div>

      <div className="pt-4 mt-2 border-t border-slate-800/70 flex items-center justify-between gap-2 text-xs font-mono">
        {maxUpgradesReached ? (
          <span className="text-amber-300 text-[11px] leading-snug">
            {promoCopy.maxUpgradesReached}
          </span>
        ) : isTierSoldOutToday ? (
          <span className="text-amber-400 text-[11px]">
            {(TIER_SOLD_OUT_COPY[language] || TIER_SOLD_OUT_COPY.en)(upgradePreview?.effectiveDurationAfterAdd)}
          </span>
        ) : exceedsSlotWindow ? (
          <span className="text-amber-400 text-[11px]">
            {formatBookingTemplate(t.booking.addonDoesNotFit, {
              minutes: addonMin,
              maxMinutes: maxSlotMinutes,
              startTime,
            })}
          </span>
        ) : (
          <span className={isChecked ? 'text-sky-400 font-bold' : 'text-slate-400'}>
            {isChecked
              ? `${t.booking.addedToFlight}${addonMin > 0 ? ` (+${addonMin} ${t.booking.minutesShort})` : ''}`
              : t.booking.clickToAdd}
          </span>
        )}
        <input
          id={`${formId}-addon-${addon.id}`}
          type="checkbox"
          aria-labelledby={`${formId}-addon-${addon.id}-name`}
          checked={isChecked}
          disabled={isDisabled}
          onChange={() => !isDisabled && onToggle()}
          onClick={(event) => event.stopPropagation()}
          className="scroll-mb-56 relative z-10 size-5 shrink-0 cursor-pointer accent-sky-500 rounded border-slate-700 text-sky-500 focus:ring-sky-400 disabled:opacity-40"
        />
      </div>
    </div>
  );
}
