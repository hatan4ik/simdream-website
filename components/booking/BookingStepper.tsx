'use client';

import { STEP_ADDONS, stepsFor } from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';

interface BookingStepperProps {
  /** True when the flow skips Step 2 by default (PRO, Fear of Flying, or Mission-Locked World Trio). */
  isNoiseFreeBooking: boolean;
  currentStep: number;
  /** Called with an earlier step the visitor clicked; later steps are not reachable by clicking. */
  onSelectStep: (step: number) => void;
}

/** Strips legacy leading step numbers ("2. ", "3. ", "4. ") so visible steps always number sequentially from 1. */
function stripStepPrefix(label: string): string {
  return label.replace(/^\d+\.\s*/, '');
}

/** Calendar-First Wizard Progress Bar: three steps, or two when add-ons are skipped. */
export function BookingStepper({ isNoiseFreeBooking, currentStep, onSelectStep }: BookingStepperProps) {
  const { t } = useLanguage();
  // If a fast-track user explicitly opens the optional Add-ons step, display all 3 steps while there.
  const twoStepMode = isNoiseFreeBooking && currentStep !== STEP_ADDONS;
  const visibleSteps = stepsFor(twoStepMode);
  return (
    <div className="max-w-3xl mx-auto">
      <div
        className={`grid ${
          twoStepMode ? 'grid-cols-2' : 'grid-cols-3'
        } gap-2 text-center text-xs font-mono font-semibold`}
      >
        {visibleSteps.map((item, idx) => (
          <button
            key={item.step}
            type="button"
            onClick={() => item.step < currentStep && onSelectStep(item.step)}
            className={`py-2 border-b-2 transition-colors ${
              currentStep === item.step
                ? 'border-sky-400 text-sky-400 font-bold'
                : currentStep > item.step
                ? 'border-emerald-500 text-emerald-400'
                : 'border-slate-800 text-slate-400'
            }`}
          >
            {`${idx + 1}. ${stripStepPrefix(t.booking[item.labelKey])}`}
          </button>
        ))}
      </div>
    </div>
  );
}
