import type { Language } from '@/lib/i18n/languages';
import type { WorldTour80NamespaceCopy } from './world-tour-80-meta';
import { WORLD_TOUR_80_COPY_PRIMARY } from './world-tour-80-copy-primary';
import { WORLD_TOUR_80_COPY_SECONDARY } from './world-tour-80-copy-secondary';
import { WORLD_TOUR_80_COPY_ES_DE } from './world-tour-80-copy-es-de';

/**
 * Full 7-locale `world-tour-80` namespace dictionary consumed strictly by
 * `lib/i18n/namespace-registry.ts` to emit `public/data/i18n/ns/world-tour-80/<lang>.json`.
 * Client components and Server Components must NEVER import this module directly.
 */
export const WORLD_TOUR_80_COPY: Readonly<Record<Language, WorldTour80NamespaceCopy>> = {
  ...WORLD_TOUR_80_COPY_PRIMARY,
  ...WORLD_TOUR_80_COPY_SECONDARY,
  ...WORLD_TOUR_80_COPY_ES_DE,
};
