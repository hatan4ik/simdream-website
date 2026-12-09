'use client';

import { useEffect, useState } from 'react';

/**
 * Whether the live checkout path can apply the birthday discount (`GET /api/offers/capabilities`).
 * `null` while unknown: the page then shows nothing extra, and only a definite `false` adds the notice.
 */
export function useBirthdayCapability(): boolean | null {
  const [enforceable, setEnforceable] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetch('/api/offers/capabilities', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { birthdayDiscountEnforceable?: unknown } | null) => {
        if (!cancelled && typeof data?.birthdayDiscountEnforceable === 'boolean') {
          setEnforceable(data.birthdayDiscountEnforceable);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        // Unknown stays unknown: the page keeps its default copy.
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return enforceable;
}
