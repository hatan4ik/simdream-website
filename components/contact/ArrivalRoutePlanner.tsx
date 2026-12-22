'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Accessibility, Car, Compass, Footprints, Navigation, Train } from 'lucide-react';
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
          {c.calcSubtitle}
        </p>
      </div>

      {/* Interactive Dynamic Route Engine Box */}
      <div className="p-5 sm:p-6 rounded-2xl border border-sky-500/30 bg-slate-900/90 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Compass aria-hidden="true" className="w-5 h-5 text-sky-400" />
            <span className="text-sm font-bold text-white font-mono">
              {c.calcTitle}
            </span>
          </div>
        </div>

        {/* Quick Starting Point Pills */}
        <div className="space-y-2">
          <span className="block text-xs text-slate-400 font-semibold">
            {c.choosePreset}
          </span>
          <div role="group" aria-label={c.choosePreset} className="flex flex-wrap gap-1.5">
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-700'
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
              value={customOrigin}
              onChange={(e) => setCustomOrigin(e.target.value)}
              placeholder={c.customPlaceholder}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Travel Mode Switcher */}
        <div role="group" aria-label={t.contact.directionsTitle} className="grid grid-cols-3 gap-2">
          {(
            [
              {
                id: 'transit',
                label: c.modes.transit,
                icon: Train,
              },
              {
                id: 'driving',
                label: c.modes.driving,
                icon: Car,
              },
              {
                id: 'walking',
                label: c.modes.walking,
                icon: Footprints,
              },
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
                className={`p-2.5 rounded-xl border text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/15 text-white'
                    : disabled
                    ? 'border-slate-800 bg-slate-950/70 text-slate-400 opacity-50 cursor-not-allowed'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-white'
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5 font-mono text-xs">
            <span className="text-slate-400">
              {c.destinationLabel}{' '}
              <strong className="text-white">{t.contact.addressLine1}</strong>
            </span>
            {!hasCustomOrigin && (
              <div className="flex items-center gap-3 tabular-nums" dir="ltr">
                <bdi dir="ltr" className="text-sky-400 font-bold">
                  ~{formattedDistanceKm} {language === 'ru' ? 'км' : language === 'he' ? 'ק״מ' : language === 'ar' ? 'كم' : 'km'}
                </bdi>
                {!isWalkingLongDistance && (
                  <bdi dir="ltr" className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                    ~{activeEtaMinutes} {language === 'ru' ? 'мин' : language === 'he' ? 'דק׳' : language === 'ar' ? 'دقيقة' : language === 'de' ? 'Min.' : 'min'}
                  </bdi>
                )}
              </div>
            )}
          </div>

          {!hasCustomOrigin && !isWalkingLongDistance && (
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {getPresetSteps(activePreset, language, travelMode)}
            </p>
          )}

          {travelMode === 'transit' && (
            <p className="text-xs text-amber-300/90 leading-relaxed border-t border-slate-800/80 pt-2.5">
              {c.shabbatTransitNote}
            </p>
          )}

          <div className="pt-1 flex flex-wrap gap-2">
            <a
              href={dynamicGoogleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-bold transition-colors shadow-md"
            >
              <Navigation aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{c.launchMaps}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Static Reference Cards for Light Rail (Yehudit), Israel Railways (HaShalom), and Street/Private Parking */}
      <div className="space-y-3">
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start gap-4 sd-card-lift">
          <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-1">
            <Navigation aria-hidden="true" className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-sm">
            <h3 className="font-bold text-white">{t.contact.lightRailTitle}</h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              {t.contact.lightRailDesc}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start gap-4 sd-card-lift">
          <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-1">
            <Train aria-hidden="true" className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-sm">
            <h3 className="font-bold text-white">{t.contact.trainTitle}</h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              {t.contact.trainDesc}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start gap-4 sd-card-lift">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 mt-1">
            <Car aria-hidden="true" className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-sm">
            <h3 className="font-bold text-white">{t.contact.carTitle}</h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              {t.contact.carDesc}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-start gap-4 sd-card-lift">
          <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-1">
            <Accessibility aria-hidden="true" className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 text-sm">
            <h3 className="font-bold text-white">{c.accessibilityTitle}</h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              {c.accessibilityDesc}
            </p>
            <Link
              href={localHref('/accessibility')}
              className="inline-block text-xs font-mono font-semibold text-sky-400 hover:text-sky-300 hover:underline"
            >
              {c.accessibilityLink}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
