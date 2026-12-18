'use client';

import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { WorldTrioDialog } from './WorldTrioDialog';
import { WORLD_TRIO_MODAL_COPY_HE, type WorldTrioModalCopy } from './world-trio-modal-he';

interface WorldTrioTriggerProps {
  /** When set, uses the focused Trio label and opens directly on that Trio's 3 airports. */
  addonId?: string | null;
  /** Open the `/experiences#world-routes` link in a new tab (use on `/book`). */
  openGuideInNewTab?: boolean;
  /** Optional external click handler when the parent owns a shared `WorldTrioDialog`. */
  onOpen?: () => void;
  /** Prevent click from bubbling to a clickable parent card (e.g. `AddonCard`). */
  stopPropagation?: boolean;
  /** SSR-hydrated modal copy slice when parent already owns the `experiences` namespace. */
  modalCopy?: WorldTrioModalCopy;
  className?: string;
}

/**
 * Compact, WCAG-AA trigger that opens the World Trio explainer / route inspector dialog.
 * Self-manages its lazy `WorldTrioDialog` unless `onOpen` is supplied by a parent list.
 */
export function WorldTrioTrigger({
  addonId = null,
  openGuideInNewTab = false,
  onOpen,
  stopPropagation = false,
  modalCopy,
  className = '',
}: WorldTrioTriggerProps) {
  const { language } = useLanguage();
  const [localOpen, setLocalOpen] = useState(false);
  const experiencesCopy = useOptionalNamespaceCopy('experiences', language, !modalCopy && language !== 'he');
  const copy = modalCopy ?? experiencesCopy?.modal ?? WORLD_TRIO_MODAL_COPY_HE;
  const label = addonId ? copy.inspectTrioRoute : copy.whatIsWorldTrio;

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) event.stopPropagation();
    if (onOpen) {
      onOpen();
    } else {
      setLocalOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-world-trio-trigger={addonId ?? 'general'}
        onClick={handleClick}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-md py-1 text-xs font-semibold text-sky-300 hover:text-sky-200 underline decoration-sky-400/50 underline-offset-4 hover:decoration-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer transition-colors touch-manipulation ${className}`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {!onOpen && (
        <WorldTrioDialog
          open={localOpen}
          initialAddonId={addonId}
          openGuideInNewTab={openGuideInNewTab}
          onClose={() => setLocalOpen(false)}
        />
      )}
    </>
  );
}
