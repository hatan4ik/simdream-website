import { WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';

/** Exact intrinsic pixel size of every 16:7 World Trio scenic approach banner. */
export const WORLD_ROUTE_BANNER_DIMENSIONS = {
  width: 640,
  height: 280,
} as const;

const WORLD_ROUTE_BANNER_BY_ID: Readonly<Record<string, string>> = Object.fromEntries(
  WORLD_ROUTES_META.map((route) => [route.id, `/media/routes/${route.id}.webp`])
);

/**
 * Returns the bespoke 1-of-1 optimized WebP scenic approach banner path
 * for a curated World Trio route, or `undefined` if unknown.
 */
export function getWorldRouteBannerSrc(routeId: string): string | undefined {
  return WORLD_ROUTE_BANNER_BY_ID[routeId];
}
