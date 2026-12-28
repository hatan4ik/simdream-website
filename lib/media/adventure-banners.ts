import { ADVENTURES_META } from '@/lib/data/experience-routes-meta';

/** Exact intrinsic pixel size of every 16:7 Flight Adventure scenario banner. */
export const ADVENTURE_BANNER_DIMENSIONS = {
  width: 640,
  height: 280,
} as const;

const ADVENTURE_BANNER_BY_ID: Readonly<Record<string, string>> = Object.fromEntries(
  ADVENTURES_META.map((adventure) => [adventure.id, `/media/adventures/${adventure.id}.webp`])
);

/**
 * Returns the bespoke 1-of-1 optimized WebP scenario banner path for a curated
 * Flight Adventure, or `undefined` if unknown.
 */
export function getAdventureBannerSrc(adventureId: string): string | undefined {
  return ADVENTURE_BANNER_BY_ID[adventureId];
}
