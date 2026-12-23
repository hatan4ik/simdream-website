'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Accessibility, Car, Compass, ExternalLink, Footprints, Navigation, Train } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { FACILITY_INFO, ROUTE_ORIGIN_PRESETS } from '@/lib/config/facility-info';
import {
  getPresetLabel,
  getPresetSteps,
  type ContactTravelMode as TravelMode,
} from '@/lib/contact/preset-localizations';
import type { ContactCopy } from '@/components/contact/contact-copy';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';

interface ArrivalRoutePlannerProps {
  initialLanguage?: Language;
  initialCopy?: ContactCopy;
}

function formatMinuteUnit(minutes: number, copy: ContactCopy): string {
  // Arabic 3–10 takes plural (دقائق); 11+ takes singular accusative (دقيقة).
  if (copy.unitMinFew && minutes >= 3 && minutes <= 10) return copy.unitMinFew;
  return copy.unitMin;
}

/** Interactive Google Maps Directions route calculator and transit reference cards for `/contact`. */
export function ArrivalRoutePlanner({ initialLanguage, initialCopy }: ArrivalRoutePlannerProps) {
  const { t, language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const c = useNamespaceCopy(
    'contact',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? CONTACT_COPY_HE
  );

  // Dynamic Arrival & Route Calculator State
  const [selectedPresetId, setSelectedPresetId] = useState<string>('yehudit-lrt');
  const [customOrigin, setCustomOrigin] = useState<string>('');
  const [travelMode, setTravelMode] = useState<TravelMode>('transit');

  const activePreset = useMemo(
    () => ROUTE_ORIGIN_PRESETS.find((p) => p.id === selectedPresetId) || ROUTE_ORIGIN_PRESETS[0],
    [selectedPresetId]
  );

  const hasCustomOrigin = customOrigin.trim().length > 0;
  // Build dynamic Google Maps Directions URL with origin, destination Place ID, and travelmode
  const dynamicGoogleMapsDirectionsUrl = useMemo(() => {
    const params = new URLSearchParams({
      api: '1',
      destination: 'Gershon Shatz St 36, Tel Aviv-Yafo, Israel',
      destination_place_id: FACILITY_INFO.placeId,
      travelmode: travelMode,
    });

    if (hasCustomOrigin) {
      params.set('origin', customOrigin.trim());
    } else if (activePreset) {
      params.set('origin', activePreset.query);
    }

    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }, [customOrigin, hasCustomOrigin, activePreset, travelMode]);

  const activeDistanceKm = activePreset.distanceKm;
  const formattedDistanceKm = useMemo(
    () =>
      new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-latn' : language, {
        maximumFractionDigits: 2,
      }).format(activeDistanceKm),
    [activeDistanceKm, language]
  );
  const isWalkingLongDistance = travelMode === 'walking' && activeDistanceKm > 2;
  const activeEtaMinutes =
    travelMode === 'walking'
      ? activePreset.walkingMinutes ?? Math.round(activePreset.distanceKm * 12)
      : travelMode === 'driving'
      ? activePreset.drivingMinutes
      : activePreset.transitMinutes;

  return (
    /* Left 7 Columns: Dynamic Route Calculator + Transit Modes */
    <div className="lg:col-span-7 space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-white">{t.contact.directionsTitle}</h2>
        <p className="text-xs sm:text-sm text-slate-400">
          <BidiText text={c.calcSubtitle} />
        </p>
      </div>

      {/* Interactive Dynamic Route Engine Box */}
      <div className="p-5 sm:p-6 rounded-2xl border border-sky-500/30 bg-slate-900/90 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Compass aria-hidden="true" className="w-5 h-5 text-sky-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {c.calcTitle}
            </h3>
          </div>
        </div>

        {/* Quick Starting Point Pills */}
        <div className="space-y-2.5">
          <span className="block text-xs text-slate-300 font-medium">
            {c.choosePreset}
          </span>
          <div role="group" aria-label={c.choosePreset} className="flex flex-wrap gap-2">
            {ROUTE_ORIGIN_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id && !hasCustomOrigin;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedPresetId(preset.id);
                    setCustomOrigin('');
                    if (preset.distanceKm > 2 && travelMode === 'walking') {
                      setTravelMode('transit');
                    }
                  }}
                  className={`min-h-9 px-3.5 py-1.5 rounded-[980px] border text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-400 border-sky-400 text-slate-950 font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-sky-500/50 hover:text-white'
                  }`}
                >
                  {getPresetLabel(preset, language)}
                </button>
              );
            })}
          </div>

          <div className="pt-1">
            <label htmlFor="custom-origin-input" className="sr-only">
              {c.customSrOnly}
            </label>
            <input
              id="custom-origin-input"
              name="customOrigin"
              type="text"
              autoComplete="street-address"
              value={customOrigin}
              onChange={(e) => {
                const nextOrigin = e.target.value;
                setCustomOrigin(nextOrigin);
                if (!nextOrigin.trim() && activeDistanceKm > 2 && travelMode === 'walking') {
                  setTravelMode('transit');
                }
              }}
              placeholder={c.customPlaceholder}
              className="w-full min-h-11 rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Travel Mode Switcher */}
        <div role="group" aria-label={t.contact.directionsTitle} className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'transit', label: c.modes.transit, icon: Train },
              { id: 'driving', label: c.modes.driving, icon: Car },
              { id: 'walking', label: c.modes.walking, icon: Footprints },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = travelMode === mode.id;
            const disabled = mode.id === 'walking' && !hasCustomOrigin && activeDistanceKm > 2;
            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => setTravelMode(mode.id)}
                className={`min-h-11 px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/15 text-white'
                    : disabled
                    ? 'border-slate-800 bg-slate-950/70 text-slate-400 opacity-50 cursor-not-allowed'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:text-white cursor-pointer'
                }`}
              >
                <Icon aria-hidden="true" className={`w-4 h-4 shrink-0 ${disabled ? 'text-slate-600' : 'text-sky-400'}`} />
                <span className="truncate">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Computed ETA, Distance & Step-by-Step Instructions */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5 text-xs">
            <span className="text-slate-400">
              {c.destinationLabel}{' '}
              <strong className="text-white"><BidiText text={t.contact.addressLine1} /></strong>
            </span>
            {!hasCustomOrigin && (
              <div className="flex items-center gap-2.5 font-mono tabular-nums" dir="ltr">
                <bdi dir="ltr" className="text-sky-400 font-bold">
                  ~{formattedDistanceKm} {c.unitKm}
                </bdi>
                {!isWalkingLongDistance && (
                  <bdi dir="ltr" className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                    ~{activeEtaMinutes} {formatMinuteUnit(activeEtaMinutes, c)}
                  </bdi>
                )}
              </div>
            )}
          </div>

          {!hasCustomOrigin && !isWalkingLongDistance && (
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              <BidiText text={getPresetSteps(activePreset, language, travelMode)} />
            </p>
          )}

          <div className="pt-1 flex flex-wrap gap-2">
            <a
              href={dynamicGoogleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'sm')}
            >
              <Navigation aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{c.launchMaps}</span>
              <ExternalLink aria-hidden="true" className="w-3.5 h-3.5 rtl:-scale-x-100" />
            </a>
          </div>
        </div>

        {/* Always-visible Shabbat transit note so Fri/Sat visitors see it in every travel mode */}
        <p className="text-xs text-amber-300 leading-relaxed border-t border-slate-800/80 pt-3">
          {c.shabbatTransitNote}
        </p>
      </div>

      {/* Compact Arrival Reference Grid (Light Rail, Train, Parking) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-1.5 sd-card-lift">
          <div className="flex items-center gap-2">
            <Navigation aria-hidden="true" className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="font-bold text-white text-xs sm:text-sm">{t.contact.lightRailTitle}</h3>
          </div>
          <p className="text-slate-300 text-xs leading-relaxed">
            <BidiText text={t.contact.lightRailDesc} />
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-1.5 sd-card-lift">
          <div className="flex items-center gap-2">
            <Train aria-hidden="true" className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="font-bold text-white text-xs sm:text-sm">{t.contact.trainTitle}</h3>
          </div>
          <p className="text-slate-300 text-xs leading-relaxed">
            <BidiText text={t.contact.trainDesc} />
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-1.5 sd-card-lift">
          <div className="flex items-center gap-2">
            <Car aria-hidden="true" className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="font-bold text-white text-xs sm:text-sm">{t.contact.carTitle}</h3>
          </div>
          <p className="text-slate-300 text-xs leading-relaxed">
            <BidiText text={t.contact.carDesc} />
          </p>
        </div>
      </div>

      {/* Accessibility & Arrival Card */}
      <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start gap-3.5 sd-card-lift">
        <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
          <Accessibility aria-hidden="true" className="w-5 h-5" />
        </div>
        <div className="space-y-1.5 text-sm">
          <h3 className="font-bold text-white">{c.accessibilityTitle}</h3>
          <p className="text-slate-300 text-xs leading-relaxed">
            <BidiText text={c.accessibilityDesc} />
          </p>
          <Link
            href={localHref('/accessibility')}
            className="inline-block text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline"
          >
            {c.accessibilityLink}
          </Link>
        </div>
      </div>
    </div>
  );
}
