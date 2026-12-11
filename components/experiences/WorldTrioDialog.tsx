'use client';

import dynamic from 'next/dynamic';

const LazyWorldTrioDialogBody = dynamic(
  () => import('./WorldTrioDialogBody').then((mod) => mod.WorldTrioDialogBody),
  { ssr: false }
);

interface WorldTrioDialogProps {
  open: boolean;
  /** Optional bookable Trio add-on ID to open focused directly on that Trio's 3 airports. */
  initialAddonId?: string | null;
  /** Open the `/experiences#world-routes` footer link in a new tab (use on `/book`). */
  openGuideInNewTab?: boolean;
  onClose: () => void;
}

/**
 * Thin lazy wrapper for the World Trio explainer & route inspector modal.
 * Renders nothing and downloads 0 KB of `experience-routes.ts` until `open` becomes true.
 */
export function WorldTrioDialog({
  open,
  initialAddonId = null,
  openGuideInNewTab = false,
  onClose,
}: WorldTrioDialogProps) {
  if (!open) return null;
  return (
    <LazyWorldTrioDialogBody
      initialAddonId={initialAddonId}
      openGuideInNewTab={openGuideInNewTab}
      onClose={onClose}
    />
  );
}
