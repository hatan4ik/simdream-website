import { WORLD_TRIO_MODAL_COPY } from '@/components/experiences/world-trio-modal-copy';
import { LANGUAGES, type Language } from '@/lib/i18n/languages';
import { ADVENTURES, WORLD_ROUTES } from './experience-routes';
import type { AdventureCopy, ExperiencesNamespaceCopy, WorldRouteCopy } from './experience-routes-meta';
import { EXPERIENCE_ROUTES_SECTION_TEMPLATES } from './experience-routes-section-copy';

function buildLocaleExperiencesCopy(language: Language): ExperiencesNamespaceCopy {
  const routes: Record<string, WorldRouteCopy> = {};
  for (const route of WORLD_ROUTES) {
    routes[route.id] = route.copy[language] ?? route.copy.en;
  }
  const adventures: Record<string, AdventureCopy> = {};
  for (const adventure of ADVENTURES) {
    adventures[adventure.id] = adventure.copy[language] ?? adventure.copy.en;
  }
  return {
    section: EXPERIENCE_ROUTES_SECTION_TEMPLATES[language] ?? EXPERIENCE_ROUTES_SECTION_TEMPLATES.en,
    routes,
    adventures,
    modal: WORLD_TRIO_MODAL_COPY[language] ?? WORLD_TRIO_MODAL_COPY.en,
  };
}

/**
 * Full 7-locale `experiences` namespace dictionary consumed by `lib/i18n/namespace-registry.ts`
 * and emitted to `public/data/i18n/ns/experiences/<lang>.json` by `scripts/generate-i18n-bundles.ts`.
 * Client components must NEVER import this module directly.
 */
export const EXPERIENCES_NAMESPACE_COPY: Readonly<Record<Language, ExperiencesNamespaceCopy>> = Object.fromEntries(
  LANGUAGES.map(({ code }) => [code, buildLocaleExperiencesCopy(code)])
) as Record<Language, ExperiencesNamespaceCopy>;
