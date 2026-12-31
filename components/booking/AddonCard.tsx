'use client';

import type { ReactNode } from 'react';
import { Check, Plus } from 'lucide-react';
import { WorldRouteBanner } from '@/components/experiences/WorldRouteBanner';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { AddonPromoCallout, resolveAddonCardPromoState } from '@/components/booking/AddonPromoCallout';
import type { StorefrontExpressCopy } from '@/components/scheduler/storefront-express-copy';
import type { WorldRouteMeta } from '@/lib/data/experience-routes-meta';
import type { FlightAddon } from '@/types';
import type { AddonUpgradePreview } from '@/lib/scheduler/mission-upgrade-promo';
import { formatBookingTemplate, type UpgradePromoCopy } from '@/lib/booking/client';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';

interface WizardAddonCardProps {
  variant?: 'wizard';
  formId: string;
  addon: FlightAddon;
  isChecked: boolean;
  exceedsSlotWindow: boolean;
  tierSoldOutToday?: boolean;
  maxUpgradesReached?: boolean;
  upgradePreview?: AddonUpgradePreview;
  isBundledInActivePromo?: boolean;
  maxSlotMinutes: number;
  startTime: string;
  onToggle: () => void;
  onInspectTrio?: () => void;
  routeMeta?: WorldRouteMeta;
}

interface StorefrontAddonCardProps {
  variant: 'storefront';
  addon: FlightAddon;
  icon: ReactNode;
  isWorldBundle: boolean;
  hasSelectedAddons: boolean;
  preview: AddonUpgradePreview;
  isBundledInActivePromo: boolean;
  maxAvailableMinutes: number;
  selectedStartTime?: string;
  expressCopy: StorefrontExpressCopy;
  promoCopy: UpgradePromoCopy;
  onToggle: () => void;
  onInspectTrio?: () => void;
  routeMeta?: WorldRouteMeta;
}

type AddonCardProps = WizardAddonCardProps | StorefrontAddonCardProps;

function AddonCardView({
  mode,
  addon,
  isChecked,
  isMissionModule,
  exceedsSlotWindow,
  tierSoldOutToday,
  maxUpgradesReached,
  upgradePreview,
  isBundledInActivePromo,
  maxSlotMinutes,
  promoCopy,
  onToggle,
  onInspectTrio,
  routeMeta,
  showTrioTrigger,
  formId,
  wizardLabels,
  storefront,
}: {
  mode: 'wizard' | 'storefront';
  addon: FlightAddon;
  isChecked: boolean;
  isMissionModule: boolean;
  exceedsSlotWindow: boolean;
  tierSoldOutToday: boolean;
  maxUpgradesReached: boolean;
  upgradePreview?: AddonUpgradePreview;
  isBundledInActivePromo: boolean;
  maxSlotMinutes: number;
  promoCopy: UpgradePromoCopy;
  onToggle: () => void;
  onInspectTrio?: () => void;
  routeMeta?: WorldRouteMeta;
  showTrioTrigger: boolean;
  formId?: string;
  wizardLabels?: {
    minutesShort: string;
    noSlotsText: string;
    doesNotFitText: string;
    addedText: string;
    clickToAddText: string;
  };
  storefront?: {
    icon: ReactNode;
    isWorldBundle: boolean;
    hasSelectedAddons: boolean;
    selectedStartTime?: string;
    expressCopy: StorefrontExpressCopy;
  };
}) {
  const addonMin = addon.durationMinutes || 0;
  const { isTierSoldOutToday, isDisabled, showPromoCallout, promo } = resolveAddonCardPromoState({
    isChecked,
    isMissionModule,
    exceedsSlotWindow,
    tierSoldOutToday,
    maxUpgradesReached,
    maxSlotMinutes,
    upgradePreview,
  });
  const isStorefront = mode === 'storefront' && Boolean(storefront);
  const rounded = isStorefront ? 'rounded' : 'rounded-md';

  const hasBanner = Boolean(routeMeta);
  const cardClass = isStorefront
    ? `${hasBanner ? 'overflow-hidden' : 'p-4 sm:p-5'} rounded-xl border transition-colors flex flex-col justify-between ${
        isDisabled
          ? 'border-slate-800/50 bg-slate-950/40'
          : isChecked
          ? 'border-sky-400 bg-sky-500/10 ring-1 ring-sky-400/40'
          : storefront!.hasSelectedAddons
          ? 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
          : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
      }`
    : `scroll-mb-56 relative ${hasBanner ? 'overflow-hidden' : 'p-5'} rounded-xl border transition-colors flex flex-col justify-between ${
        isDisabled
          ? 'border-slate-800/50 bg-slate-950/40 cursor-not-allowed'
          : isChecked
          ? 'border-sky-400 bg-sky-500/10 cursor-pointer'
          : isMissionModule
          ? 'border-sky-500/30 bg-slate-900/80 hover:border-sky-400/60 cursor-pointer'
          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 cursor-pointer'
      }`;

  const badges = (
    <div className="flex items-center gap-1.5 shrink-0">
      {addonMin > 0 && !showPromoCallout && (
        <span className={`text-xs font-mono font-semibold tabular-nums text-sky-300 px-2 py-0.5 ${rounded} bg-sky-500/15 border border-sky-500/30`}>
          {isStorefront ? (
            <bdi dir="ltr">{storefront!.expressCopy.plusMinutesLong(addonMin)}</bdi>
          ) : (
            <bdi dir="ltr">{`+${addonMin} ${wizardLabels!.minutesShort}`}</bdi>
          )}
        </span>
      )}
      {isChecked && isBundledInActivePromo ? (
        <span className={`text-xs font-mono font-semibold text-emerald-400 px-2 py-0.5 ${rounded} bg-emerald-500/15 border border-emerald-500/30`}>
          {promoCopy.includedInPromo}
        </span>
      ) : showPromoCallout ? (
        <span className={`text-xs font-mono tabular-nums line-through text-slate-400 px-2 py-0.5 ${rounded} bg-slate-900/70 border border-slate-700/60`}>
          <bdi dir="ltr">+{formatCurrency(addon.priceIls)}</bdi>
        </span>
      ) : (
        <span className={`text-sm font-mono font-bold tabular-nums text-emerald-400 px-2 py-0.5 ${rounded} bg-emerald-500/10 border border-emerald-500/20`}>
          <bdi dir="ltr">+{formatCurrency(addon.priceIls)}</bdi>
        </span>
      )}
    </div>
  );

  const statusText = maxUpgradesReached ? (
    <span className={isStorefront ? 'text-xs font-mono text-amber-300 leading-snug' : 'text-amber-300 text-xs leading-snug'}>
      {promoCopy.maxUpgradesReached}
    </span>
  ) : isTierSoldOutToday ? (
    <span className={isStorefront ? 'text-xs font-mono text-amber-400' : 'text-amber-400 text-xs'}>
      {isStorefront
        ? storefront!.expressCopy.noOpenDurationSlotsToday(upgradePreview!.effectiveDurationAfterAdd)
        : wizardLabels!.noSlotsText}
    </span>
  ) : exceedsSlotWindow ? (
    <span className={isStorefront ? 'text-xs font-mono text-amber-400' : 'text-amber-400 text-xs'}>
      {isStorefront
        ? storefront!.expressCopy.exceedsSlotWindow(maxSlotMinutes, storefront!.selectedStartTime)
        : wizardLabels!.doesNotFitText}
    </span>
  ) : isStorefront ? (
    <span className="text-xs font-mono text-slate-400">
      {showPromoCallout && promo
        ? storefront!.expressCopy.slotTimeUsed(promo.effectiveDurationMinutes)
        : addonMin > 0
        ? storefront!.expressCopy.extendsFlightBy(addonMin)
        : storefront!.expressCopy.includedDuringSession}
    </span>
  ) : (
    <span className={isChecked ? 'text-sky-400 font-bold' : 'text-slate-400'}>
      {isChecked ? wizardLabels!.addedText : wizardLabels!.clickToAddText}
    </span>
  );

  const innerContent = (
    <>
      <div className="space-y-2.5">
        {isStorefront ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {storefront!.icon}
                <span className="text-xs font-medium text-slate-400">
                  {storefront!.isWorldBundle
                    ? storefront!.expressCopy.worldTrioRoute
                    : addonMin > 0
                    ? storefront!.expressCopy.cockpitModule
                    : storefront!.expressCopy.guestExtra}
                </span>
              </div>
              {badges}
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">{addon.name}</h3>
          </>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <label
              htmlFor={`${formId}-addon-${addon.id}`}
              id={`${formId}-addon-${addon.id}-name`}
              className={`text-base font-semibold text-white leading-snug after:absolute after:inset-0 after:rounded-xl ${
                isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              {addon.name}
            </label>
            {badges}
          </div>
        )}
        {routeMeta && (
          <div className="flex flex-wrap items-center gap-1.5" data-route-icao-chips={routeMeta.id}>
            {routeMeta.airports.map((airport) => (
              <bdi
                key={airport.icao}
                dir="ltr"
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900/80 px-1.5 py-0.5 font-mono text-xs font-bold text-sky-300 tracking-wide"
              >
                {airport.icao}
                <span className="font-normal text-slate-400">{airport.iata}</span>
              </bdi>
            ))}
          </div>
        )}
        <p className={`text-sm sm:text-xs text-slate-300 leading-relaxed ${hasBanner ? 'line-clamp-3' : ''}`}>{addon.description}</p>
        {showTrioTrigger && onInspectTrio && (
          <div className={isStorefront ? undefined : 'relative z-10 inline-flex'}>
            <WorldTrioTrigger addonId={addon.id} onOpen={onInspectTrio} stopPropagation={!isStorefront} />
          </div>
        )}
        {showPromoCallout && promo && (
          <AddonPromoCallout addonId={addon.id} promo={promo} promoCopy={promoCopy} />
        )}
      </div>

      <div className={isStorefront ? 'pt-4 mt-3 border-t border-slate-800/80 flex items-center justify-between gap-3' : 'pt-4 mt-2 border-t border-slate-800/70 flex items-center justify-between gap-2 text-xs font-mono'}>
        {statusText}
        {isStorefront ? (
          <button
            type="button"
            disabled={isDisabled}
            onClick={onToggle}
            aria-pressed={isChecked}
            className={`min-h-11 px-3.5 py-2 rounded-lg font-mono text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              isDisabled
                ? 'bg-slate-900 text-slate-400 opacity-60 cursor-not-allowed'
                : isChecked
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
            }`}
          >
            {isChecked ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{isChecked ? storefront!.expressCopy.addedToFlight : storefront!.expressCopy.addToFlight}</span>
          </button>
        ) : (
          <input
            id={`${formId}-addon-${addon.id}`}
            type="checkbox"
            aria-labelledby={`${formId}-addon-${addon.id}-name`}
            checked={isChecked}
            disabled={isDisabled}
            onChange={() => !isDisabled && onToggle()}
            className="scroll-mb-56 relative z-10 size-5 shrink-0 cursor-pointer accent-sky-500 rounded border-slate-700 text-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          />
        )}
      </div>
    </>
  );

  return (
    <div
      data-addon-card={isStorefront ? addon.id : undefined}
      data-addon-selected={isStorefront ? (isChecked ? 'true' : 'false') : undefined}
      data-addon-deemphasized={isStorefront ? (!isChecked && storefront!.hasSelectedAddons ? 'true' : 'false') : undefined}
      className={cardClass}
    >
      {hasBanner && routeMeta ? (
        <>
          <WorldRouteBanner routeId={routeMeta.id} flush />
          <div className={`flex-1 flex flex-col justify-between ${isStorefront ? 'p-4 sm:p-5' : 'p-5'}`}>
            {innerContent}
          </div>
        </>
      ) : innerContent}
    </div>
  );
}

function WizardAddonCard(props: WizardAddonCardProps) {
  const { t } = useLanguage();
  const { upgradePromo: promoCopy, express: expressCopy, calendar: calendarCopy } = useBookingSchedulerCopy();
  const addonMin = props.addon.durationMinutes || 0;
  return (
    <AddonCardView
      mode="wizard"
      addon={props.addon}
      isChecked={props.isChecked}
      isMissionModule={addonMin > 0}
      exceedsSlotWindow={props.exceedsSlotWindow}
      tierSoldOutToday={props.tierSoldOutToday ?? false}
      maxUpgradesReached={props.maxUpgradesReached ?? false}
      upgradePreview={props.upgradePreview}
      isBundledInActivePromo={props.isBundledInActivePromo ?? false}
      maxSlotMinutes={props.maxSlotMinutes}
      promoCopy={promoCopy}
      onToggle={props.onToggle}
      onInspectTrio={props.onInspectTrio}
      routeMeta={props.routeMeta}
      showTrioTrigger={Boolean(props.onInspectTrio)}
      formId={props.formId}
      wizardLabels={{
        minutesShort: t.booking.minutesShort,
        noSlotsText: props.upgradePreview?.effectiveDurationAfterAdd
          ? expressCopy.noOpenDurationSlotsToday(props.upgradePreview.effectiveDurationAfterAdd)
          : calendarCopy.noSlotsToday,
        doesNotFitText: formatBookingTemplate(t.booking.addonDoesNotFit, {
          minutes: addonMin,
          maxMinutes: props.maxSlotMinutes,
          startTime: props.startTime,
        }),
        addedText: `${t.booking.addedToFlight}${addonMin > 0 ? ` (+${addonMin} ${t.booking.minutesShort})` : ''}`,
        clickToAddText: t.booking.clickToAdd,
      }}
    />
  );
}

/** Unified cockpit upgrade card supporting both Wizard checkbox (`variant="wizard"`) and Express Shop toggle (`variant="storefront"`). */
export function AddonCard(props: AddonCardProps) {
  if (props.variant === 'storefront') {
    return (
      <AddonCardView
        mode="storefront"
        addon={props.addon}
        isChecked={props.preview.isChecked}
        isMissionModule={props.preview.isMission}
        exceedsSlotWindow={!props.preview.fitsSlot}
        tierSoldOutToday={false}
        maxUpgradesReached={props.preview.wouldExceedCap}
        upgradePreview={props.preview}
        isBundledInActivePromo={props.isBundledInActivePromo}
        maxSlotMinutes={props.maxAvailableMinutes}
        promoCopy={props.promoCopy}
        onToggle={props.onToggle}
        onInspectTrio={props.onInspectTrio}
        routeMeta={props.routeMeta}
        showTrioTrigger={props.isWorldBundle && Boolean(props.onInspectTrio)}
        storefront={{
          icon: props.icon,
          isWorldBundle: props.isWorldBundle,
          hasSelectedAddons: props.hasSelectedAddons,
          selectedStartTime: props.selectedStartTime,
          expressCopy: props.expressCopy,
        }}
      />
    );
  }
  return <WizardAddonCard {...props} />;
}
