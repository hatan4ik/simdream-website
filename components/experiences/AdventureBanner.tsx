import React from 'react';
import {
  ADVENTURE_BANNER_DIMENSIONS,
  getAdventureBannerSrc,
} from '@/lib/media/adventure-banners';

interface AdventureBannerProps {
  adventureId: string;
}

/**
 * Bespoke 16:7 scenic banner framed flush at the top of each Flight Adventure
 * card. Decorative visual context paired with the localized title and mission
 * brief immediately below (`alt=""` + `aria-hidden="true"`).
 */
export function AdventureBanner({ adventureId }: AdventureBannerProps) {
  const src = getAdventureBannerSrc(adventureId);
  if (!src) return null;

  return (
    <div
      data-adventure-banner={adventureId}
      className="-mx-6 -mt-6 overflow-hidden rounded-t-[11px] border-b border-slate-800 aspect-[16/7]"
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={ADVENTURE_BANNER_DIMENSIONS.width}
        height={ADVENTURE_BANNER_DIMENSIONS.height}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
