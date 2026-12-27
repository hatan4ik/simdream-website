'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Copies text to `navigator.clipboard` with transient copied feedback and automatic timer cleanup.
 * Supports both single-target (`copied`) and multi-target (`copiedKey === id`) buttons.
 */
export function useCopyToClipboard(resetMs = 2500) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
    };
  }, [clearTimer]);

  const reset = useCallback(() => {
    clearTimer();
    setCopiedKey(null);
  }, [clearTimer]);

  const copy = useCallback(
    async (text: string, key = text): Promise<boolean> => {
      if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return false;
      try {
        await navigator.clipboard.writeText(text);
        if (mountedRef.current) {
          setCopiedKey(key);
          clearTimer();
          if (resetMs > 0) {
            timerRef.current = setTimeout(() => {
              setCopiedKey(null);
              timerRef.current = null;
            }, resetMs);
          }
        }
        return true;
      } catch {
        return false;
      }
    },
    [clearTimer, resetMs]
  );

  return { copied: copiedKey !== null, copiedKey, copy, reset };
}
