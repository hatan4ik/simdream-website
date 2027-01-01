'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Accessibility, RotateCcw, X } from 'lucide-react';
import { ACCESSIBILITY_MENU_COPY, type AccessibilityMenuCopy } from '@/lib/accessibility/menu-copy';
import {
  A11Y_MENU_OPEN_EVENT,
  DEFAULT_A11Y_PREFS,
  applyA11yPrefsToDocument,
  countActiveA11yPrefs,
  isDefaultA11yPrefs,
  loadA11yPrefs,
  openAccessibilityMenu,
  saveA11yPrefs,
  type AccessibilityPrefs,
  type TextScale,
} from '@/lib/accessibility/preferences';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { MODAL_SHELL, useNativeModal } from '@/lib/ui/use-native-modal';

const TEXT_SCALES: readonly TextScale[] = ['md', 'lg', 'xl'];

const SWITCH_CLASS =
  'relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-slate-500 bg-slate-800 transition-colors before:absolute before:start-0.5 before:top-0.5 before:h-4.5 before:w-4.5 before:rounded-full before:bg-slate-300 before:transition-transform checked:border-sky-400 checked:bg-sky-700 checked:before:translate-x-5 checked:before:bg-white rtl:checked:before:-translate-x-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onLabel: string;
  offLabel: string;
  onChange: (checked: boolean) => void;
}

function AccessibilityToggleRow({
  id,
  label,
  description,
  checked,
  onLabel,
  offLabel,
  onChange,
}: ToggleRowProps) {
  return (
    <li className="rounded-xl border border-slate-700 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <label htmlFor={id} className="block cursor-pointer text-sm font-semibold text-white">
            {label}
          </label>
          <p className="text-xs leading-relaxed text-slate-300">{description}</p>
        </div>
        <div className="flex min-h-11 shrink-0 items-center gap-2 text-xs text-slate-200">
          <span aria-hidden="true">{checked ? onLabel : offLabel}</span>
          <input
            id={id}
            type="checkbox"
            role="switch"
            {...({ switch: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className={SWITCH_CLASS}
          />
        </div>
      </div>
    </li>
  );
}

function AccessibilityDialog({
  id,
  copy,
  prefs,
  onUpdate,
  onReset,
  onClose,
}: {
  id: string;
  copy: AccessibilityMenuCopy;
  prefs: AccessibilityPrefs;
  onUpdate: (patch: Partial<AccessibilityPrefs>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const localHref = useLocalizedInternalHref();
  const titleId = `${id}-title`;
  const { dialogRef, requestClose, lightDismissPointerDown, lightDismiss } = useNativeModal(onClose);
  const isDefault = isDefaultA11yPrefs(prefs);

  return (
    <dialog
      id={id}
      ref={dialogRef}
      aria-labelledby={titleId}
      data-a11y-dialog
      className={`${MODAL_SHELL} items-end justify-center bg-slate-950/80 p-3 px-safe-area-3 pb-safe-area-3 backdrop-blur-sm sm:items-center`}
      onPointerDown={lightDismissPointerDown}
      onClick={lightDismiss}
    >
      <div className="max-h-[90svh] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-slate-700 bg-slate-900 p-5 text-start shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold text-white">
              <Accessibility className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
              <span>{copy.dialogTitle}</span>
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">{copy.dialogSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={copy.close}
            className="-m-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-white">{copy.textSizeLabel}</legend>
          <div className="grid grid-cols-3 gap-2">
            {TEXT_SCALES.map((scale) => {
              const selected = prefs.textScale === scale;
              return (
                <label
                  key={scale}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-400 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-slate-900 ${
                    selected
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-700 bg-slate-950/60 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-text-scale`}
                    value={scale}
                    checked={selected}
                    onChange={() => onUpdate({ textScale: scale })}
                    className="sr-only"
                  />
                  <span dir="auto">{copy.textSizeOptions[scale]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <ul className="space-y-2">
          <AccessibilityToggleRow
            id={`${id}-contrast`}
            label={copy.contrastLabel}
            description={copy.contrastDesc}
            checked={prefs.contrast === 'high'}
            onLabel={copy.on}
            offLabel={copy.off}
            onChange={(checked) => onUpdate({ contrast: checked ? 'high' : 'default' })}
          />
          <AccessibilityToggleRow
            id={`${id}-motion`}
            label={copy.reduceMotionLabel}
            description={copy.reduceMotionDesc}
            checked={prefs.reduceMotion}
            onLabel={copy.on}
            offLabel={copy.off}
            onChange={(checked) => onUpdate({ reduceMotion: checked })}
          />
          <AccessibilityToggleRow
            id={`${id}-links`}
            label={copy.underlineLinksLabel}
            description={copy.underlineLinksDesc}
            checked={prefs.underlineLinks}
            onLabel={copy.on}
            offLabel={copy.off}
            onChange={(checked) => onUpdate({ underlineLinks: checked })}
          />
          <AccessibilityToggleRow
            id={`${id}-spacing`}
            label={copy.readableSpacingLabel}
            description={copy.readableSpacingDesc}
            checked={prefs.readableSpacing}
            onLabel={copy.on}
            offLabel={copy.off}
            onChange={(checked) => onUpdate({ readableSpacing: checked })}
          />
          <AccessibilityToggleRow
            id={`${id}-focus`}
            label={copy.focusHighlightLabel}
            description={copy.focusHighlightDesc}
            checked={prefs.focusHighlight}
            onLabel={copy.on}
            offLabel={copy.off}
            onChange={(checked) => onUpdate({ focusHighlight: checked })}
          />
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            data-a11y-reset
            disabled={isDefault}
            onClick={onReset}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/60 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.reset}</span>
          </button>
          <Link
            href={localHref('/accessibility')}
            onClick={requestClose}
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-xs font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {copy.statementLink}
          </Link>
        </div>
      </div>
    </dialog>
  );
}

/** Persistent IS 5568 / WCAG 2.1 AA accessibility menu launcher and native modal dialog. */
export function AccessibilityMenu() {
  const { language } = useLanguage();
  const copy = ACCESSIBILITY_MENU_COPY[language] ?? ACCESSIBILITY_MENU_COPY.en;
  const dialogId = useId();
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<AccessibilityPrefs>({ ...DEFAULT_A11Y_PREFS });

  useEffect(() => {
    const initial = loadA11yPrefs();
    setPrefs(initial);
    applyA11yPrefsToDocument(initial);
    const onOpen = () => setOpen(true);
    window.addEventListener(A11Y_MENU_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(A11Y_MENU_OPEN_EVENT, onOpen);
  }, []);

  const update = (patch: Partial<AccessibilityPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      saveA11yPrefs(next);
      applyA11yPrefsToDocument(next);
      return next;
    });
  };

  const reset = () => {
    const next = { ...DEFAULT_A11Y_PREFS };
    setPrefs(next);
    saveA11yPrefs(next);
    applyA11yPrefsToDocument(next);
  };

  const activeCount = countActiveA11yPrefs(prefs);

  return (
    <>
      <aside
        data-a11y-launcher
        aria-label={copy.regionLabel}
        className="fixed start-4 bottom-[calc(max(var(--safe-area-inset-bottom,0px),var(--consent-banner-offset,0px))+var(--booking-sticky-bar-offset,0px)+1rem)] z-40 print:hidden"
      >
        <button
          type="button"
          data-a11y-trigger
          onClick={() => setOpen(true)}
          aria-label={copy.buttonLabel}
          title={copy.buttonLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? dialogId : undefined}
          className="relative inline-flex h-11 w-11 pointer-coarse:h-12 pointer-coarse:w-12 items-center justify-center rounded-full border-2 border-white/90 bg-sky-700 text-white shadow-lg transition-colors hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 touch-manipulation cursor-pointer"
        >
          <Accessibility className="h-5 w-5" aria-hidden="true" />
          {activeCount > 0 && (
            <span
              data-a11y-active-dot
              aria-hidden="true"
              className="absolute -top-0.5 -end-0.5 h-3 w-3 rounded-full border border-slate-950 bg-amber-300"
            />
          )}
        </button>
      </aside>
      {open && (
        <AccessibilityDialog
          id={dialogId}
          copy={copy}
          prefs={prefs}
          onUpdate={update}
          onReset={reset}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** Footer text button that reopens the Accessibility Options dialog via window event. */
export function AccessibilitySettingsButton({ className }: { className?: string }) {
  const { language } = useLanguage();
  const copy = ACCESSIBILITY_MENU_COPY[language] ?? ACCESSIBILITY_MENU_COPY.en;
  return (
    <button
      type="button"
      data-a11y-settings-link
      onClick={openAccessibilityMenu}
      className={className}
    >
      {copy.footerButtonLabel}
    </button>
  );
}
