'use client';

import { useEffect, useRef } from 'react';

/**
 * Resets transient pending/redirecting UI state when a browser restores a page
 * from its back/forward cache (`pageshow` with `event.persisted === true`).
 */
export function useBfcacheReset(onRestore: () => void): void {
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onRestoreRef.current();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);
}
