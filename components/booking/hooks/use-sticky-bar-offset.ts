'use client';

import { useEffect, useRef } from 'react';

/** Publishes a sticky bottom action bar's height to `--booking-sticky-bar-offset` so keyboard focus clears it. */
export function useStickyBarOffset<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const root = document.documentElement;
    const publish = () => {
      root.style.setProperty('--booking-sticky-bar-offset', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    };
    publish();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.setProperty('--booking-sticky-bar-offset', '0px');
    };
  }, []);
  return ref;
}
