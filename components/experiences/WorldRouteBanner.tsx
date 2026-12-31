import React from 'react';
import {
  WORLD_ROUTE_BANNER_DIMENSIONS,
  getWorldRouteBannerSrc,
} from '@/lib/media/world-route-banners';

interface WorldRouteBannerProps {
  routeId: string;
  /** Omit negative card margins when rendered inside a `p-0 overflow-hidden` container. */
  flush?: boolean;
}

/**
 * Bespoke 16:7 scenic final-approach banner framed flush at the top of each
 * World Trio card. Decorative visual context paired with the localized title
 * and airport roster directly below (`alt=""` + `aria-hidden="true"`), keeping
 * contrast and screen-reader navigation clean across every theme and locale.
 */
export function WorldRouteBanner({ routeId, flush = false }: WorldRouteBannerProps) {
  const src = getWorldRouteBannerSrc(routeId);
  if (!src) return null;

  return (
    <div
      data-world-route-banner={routeId}
      className={`${flush ? 'w-full' : '-mx-6 -mt-6'} overflow-hidden rounded-t-[11px] border-b border-slate-800 aspect-[16/7] shrink-0`}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={WORLD_ROUTE_BANNER_DIMENSIONS.width}
        height={WORLD_ROUTE_BANNER_DIMENSIONS.height}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
