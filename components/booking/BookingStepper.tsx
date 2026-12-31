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
      <ol
        className={`grid list-none p-0 m-0 ${
          twoStepMode ? 'grid-cols-2' : 'grid-cols-3'
        } gap-2 text-center text-xs font-mono font-semibold`}
      >
        {visibleSteps.map((item, idx) => {
          const isCurrent = currentStep === item.step;
          const canJump = item.step < currentStep;
          return (
            <li key={item.step}>
              <button
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                disabled={!canJump}
                onClick={() => canJump && onSelectStep(item.step)}
                className={`w-full py-2 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isCurrent
                    ? 'border-sky-400 text-sky-400 font-bold cursor-default'
                    : canJump
                    ? 'border-emerald-500 text-emerald-400 cursor-pointer hover:text-emerald-300'
                    : 'border-slate-800 text-slate-400 cursor-default'
                }`}
              >
                {`${idx + 1}. ${stripStepPrefix(t.booking[item.labelKey])}`}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
