import { Check, ChevronRight, Plane, X } from 'lucide-react';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import { Button } from '@/components/ui/Button';
import type { BookingBlueprintCopy } from '@/lib/i18n/booking-blueprint-copy';
import { MODAL_SHELL, useNativeModal } from '@/lib/ui/use-native-modal';
import { formatCurrency } from '@/lib/utils';
import type { SimulatorPackage } from '@/types';

interface PackageInclusionsDialogProps {
  pkg: SimulatorPackage;
  copy: BookingBlueprintCopy;
  isRTL: boolean;
  onClose: () => void;
  onSelect: (pkg: SimulatorPackage) => void;
  /** The three class strings the storefront and the wizard render differently, passed whole. */
  overlayClassName: string;
  panelClassName: string;
  /** Optional width/layout classes for the primary select button (never pass typography/shadow overrides). */
  selectButtonClassName?: string;
}

/** The "what's included" dialog of a package, shared by AmazonFlightStorefront and KantorovichCalendarScheduler. */
export function PackageInclusionsDialog({
  pkg,
  copy,
  isRTL,
  onClose,
  onSelect,
  overlayClassName,
  panelClassName,
  selectButtonClassName,
}: PackageInclusionsDialogProps) {
  const { dialogRef, requestClose, lightDismissPointerDown, lightDismiss } = useNativeModal(onClose);
  return (
    // A native modal <dialog>: the browser traps focus, handles Escape and returns focus to the
    // opener. The dialog is the full-viewport shell, so a click on it (outside the panel) dismisses.
    <dialog
      ref={dialogRef}
      aria-labelledby="blueprint-modal-title"
      className={`${MODAL_SHELL} ${overlayClassName}`}
      onPointerDown={lightDismissPointerDown}
      onClick={lightDismiss}
    >
      <div className={panelClassName}>
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-medium">
              <span>{copy.badge}</span>
            </div>
            <h2 id="blueprint-modal-title" className="text-xl sm:text-2xl font-bold text-white mt-1.5">
              {pkg.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 font-mono tabular-nums mt-0.5">
              <strong className="text-amber-400"><bdi dir="ltr">{copy.duration(pkg.durationMinutes)}</bdi></strong>{' '}
              <span aria-hidden="true">•</span>{' '}
              <bdi dir="ltr">{formatCurrency(pkg.priceIls)}</bdi>
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label={copy.closeDialogLabel}
            className="h-11 w-11 inline-flex items-center justify-center shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Inclusions Breakdown */}
        <div className="space-y-4 text-xs sm:text-sm">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <h4 className="font-bold text-white flex items-center gap-2 text-sm">
              <Plane className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>{copy.missionArch}</span>
            </h4>
            <ul className="space-y-2 text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">{copy.handsOnPic}</strong>{' '}
                  {copy.handsOnDesc(pkg.durationMinutes)}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">{copy.takeoffTitle}</strong>{' '}
                  {copy.takeoffDesc}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">{copy.worldTitle}</strong>{' '}
                  {pkg.category === 'training'
                    ? copy.worldPro
                    : pkg.category === 'fear_of_flying'
                    ? copy.worldFearOfFlying
                    : pkg.id === 'pkg-promo-45'
                    ? copy.world45
                    : pkg.durationMinutes === 120
                    ? copy.world120
                    : pkg.durationMinutes === 90
                    ? copy.world90
                    : pkg.durationMinutes === 60
                    ? copy.world60
                    : copy.worldBasic}
                  {packageHasWorldTrio(pkg) && (
                    <span className="mt-1 block">
                      <WorldTrioTrigger openGuideInNewTab />
                    </span>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">{copy.observersTitle}</strong>{' '}
                  {copy.observersDesc(pkg.guestSeats)}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">{copy.guidanceTitle}</strong>{' '}
                  {copy.guidanceDesc}
                </span>
              </li>
            </ul>
          </div>

          {/* Package Features List */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400">
              {copy.highlightsTitle}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
              {pkg.features.map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2 p-2 rounded-lg bg-slate-950/40 border border-slate-800/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0 mt-1.5" aria-hidden="true" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <Button
            type="button"
            variant="ghost"
            onClick={requestClose}
            className="w-full sm:w-auto text-slate-400 hover:text-white"
          >
            {copy.closeBtn}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onSelect(pkg);
              requestClose();
            }}
            className={selectButtonClassName}
          >
            <span className="tabular-nums">{copy.selectBtn(formatCurrency(pkg.priceIls))}</span>
            <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </dialog>
  );
}