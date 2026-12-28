import {
  WORLD_TOUR_80_HEMISPHERES,
  type WorldTourHemisphereId,
} from '@/lib/data/world-tour-80-meta';

export const WORLD_TOUR_HERO_DIMENSIONS = {
  width: 960,
  height: 340,
} as const;

export const WORLD_TOUR_CHARITY_DIMENSIONS = {
  width: 960,
  height: 300,
} as const;

export const WORLD_TOUR_LEG_DIMENSIONS = {
  width: 640,
  height: 280,
} as const;

const HERO_BY_HEMISPHERE: Readonly<Record<WorldTourHemisphereId, string>> = {
  northern: '/media/world-tour/hero-northern.webp',
  southern: '/media/world-tour/hero-southern.webp',
};

export const WORLD_TOUR_CHARITY_BANNER_SRC = '/media/world-tour/charity-relay.webp' as const;

const LEG_BANNER_BY_KEY: Readonly<Record<string, string>> = Object.fromEntries(
  (['northern', 'southern'] as const).flatMap((hemisphere) =>
    WORLD_TOUR_80_HEMISPHERES[hemisphere].legs.map((leg) => {
      const padded = String(leg.legNumber).padStart(2, '0');
      return [`${hemisphere}-${leg.legNumber}`, `/media/world-tour/leg-${hemisphere}-${padded}.webp`];
    })
  )
);

export function getWorldTourHeroSrc(hemisphere: WorldTourHemisphereId): string {
  return HERO_BY_HEMISPHERE[hemisphere];
}

export function getWorldTourLegBannerSrc(
  hemisphere: WorldTourHemisphereId,
  legNumber: number
): string | undefined {
  return LEG_BANNER_BY_KEY[`${hemisphere}-${legNumber}`];
}
