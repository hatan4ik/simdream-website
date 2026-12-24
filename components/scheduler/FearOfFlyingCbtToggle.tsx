'use client';

import React, { useId } from 'react';
import { Check, HeartHandshake, ShieldCheck, Target } from 'lucide-react';
import type { FlightAddon, PackageCategory } from '@/types';
import type { StorefrontAddonCopy } from '@/components/scheduler/storefront-copy';
import { BidiText } from '@/components/ui/BidiText';
import { useLanguage } from '@/lib/i18n/language-context';
import { CBT_WINDOW_NOTE } from '@/lib/scheduler/cbt-therapist-window';
import { formatCurrency } from '@/lib/utils';

interface FearOfFlyingCbtToggleProps {
  addon: FlightAddon;
  selected: boolean;
  onToggle: () => void;
  addonCopy: Pick<StorefrontAddonCopy, 'cbtOptionalBadge' | 'cbtAddLabel' | 'cbtSelectedLabel'>;
  testId?: string;
}

/**
 * Calm, single-choice optional Licensed CBT Therapist co-lead toggle for Fear of Flying bookings.
 * Shared across the 2-step Guided Wizard (Step 1) and the Express Shop noise-free reassurance block
 * so Fear of Flying never enters the noisy recreational add-on marketplace.
 */
function FearOfFlyingCbtToggle({
  addon,
  selected,
  onToggle,
  addonCopy,
  testId = 'booking-cbt-toggle',
}: FearOfFlyingCbtToggleProps) {
  const { language } = useLanguage();
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const noteId = `${baseId}-note`;
  const cbtWindowNote = CBT_WINDOW_NOTE[language] ?? CBT_WINDOW_NOTE.he;
  return (
    <label
      data-testid={testId}
      data-cbt-selected={selected ? 'true' : 'false'}
      className={`block p-4 sm:p-5 rounded-xl border transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-sky-400 ${
        selected
          ? 'border-sky-400 bg-sky-500/15'
          : 'border-slate-800 bg-slate-950/70 hover:border-sky-500/50'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-labelledby={titleId}
            aria-describedby={`${descId} ${noteId}`}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
              selected
                ? 'border-sky-400 bg-sky-500 text-slate-950'
                : 'border-slate-600 bg-slate-900 text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </span>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span id={titleId} className="text-sm sm:text-base font-semibold text-white leading-snug">
                {addon.name}
              </span>
              <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                {selected ? addonCopy.cbtSelectedLabel : addonCopy.cbtOptionalBadge}
              </span>
            </div>
            <bdi
              dir="ltr"
              className="text-sm sm:text-base font-mono font-bold tabular-nums text-emerald-400 shrink-0"
            >
              +{formatCurrency(addon.priceIls)}
            </bdi>
          </div>
          <p id={descId} className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {addon.description}
          </p>
          <p id={noteId} data-testid="cbt-window-note" className="text-xs text-slate-400">
            <BidiText text={cbtWindowNote} />
          </p>
        </div>
      </div>
    </label>
  );
}

interface NoiseFreeAddonsBannerProps {
  category: PackageCategory;
  addonCopy: Pick<
    StorefrontAddonCopy,
    | 'noiseFreeTrainingTitle'
    | 'noiseFreeTrainingDesc'
    | 'noiseFreeFearTitle'
    | 'noiseFreeFearDesc'
    | 'noiseFreeDirectTitle'
    | 'noiseFreeDirectDesc'
    | 'cbtOptionalBadge'
    | 'cbtAddLabel'
    | 'cbtSelectedLabel'
  >;
  cbtAddon?: FlightAddon;
  cbtSelected?: boolean;
  onToggleCbt?: () => void;
}

/** Calm reassurance banner for PRO, Fear of Flying (with optional CBT co-lead toggle), and subscription redemption. */
export function NoiseFreeAddonsBanner({
  category,
  addonCopy,
  cbtAddon,
  cbtSelected = false,
  onToggleCbt,
}: NoiseFreeAddonsBannerProps) {
  const isTraining = category === 'training';
  const isFearOfFlying = category === 'fear_of_flying';
  const bannerIcon = isTraining
    ? <Target className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
    : isFearOfFlying
    ? <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
    : <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
  const bannerTitle = isTraining
    ? addonCopy.noiseFreeTrainingTitle
    : isFearOfFlying
    ? addonCopy.noiseFreeFearTitle
    : addonCopy.noiseFreeDirectTitle;
  const bannerDesc = isTraining
    ? addonCopy.noiseFreeTrainingDesc
    : isFearOfFlying
    ? addonCopy.noiseFreeFearDesc
    : addonCopy.noiseFreeDirectDesc;

  return (
    <div className="p-5 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
          {bannerIcon}
          <span>{bannerTitle}</span>
        </div>
        <p className="text-sm font-medium text-white leading-relaxed">{bannerDesc}</p>
      </div>
      {cbtAddon && onToggleCbt && (
        <FearOfFlyingCbtToggle
          addon={cbtAddon}
          selected={cbtSelected}
          onToggle={onToggleCbt}
          addonCopy={addonCopy}
        />
      )}
    </div>
  );
}
