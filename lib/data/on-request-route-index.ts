/**
 * Lightweight index of on-request World Trio routes used by server-side checkout validation
 * and booking confirmation emails. Keeps the 2,100-line seven-language route catalog
 * (`lib/data/experience-routes.ts`) out of API route chunks in the Wix Worker.
 *
 * Parity with `WORLD_ROUTES` is enforced by `tests/unit/experience-routes.test.ts`.
 */
export const MINIMUM_ROUTE_REQUEST_MINUTES = 60 as const;

export interface OnRequestRouteSummary {
  readonly id: string;
  readonly enTitle: string;
}

export const ON_REQUEST_ROUTE_INDEX: readonly OnRequestRouteSummary[] = [
  { id: 'route-israel-home-skies', enTitle: 'Israel Home Skies' },
  { id: 'route-atlantic-outposts', enTitle: 'Atlantic Outposts' },
  { id: 'route-arctic-lights', enTitle: 'Arctic Northern Lights' },
  { id: 'route-himalaya-roof', enTitle: 'Roof of the World' },
  { id: 'route-african-horizons', enTitle: 'African Great Horizons' },
  { id: 'route-pacific-winds', enTitle: 'Pacific Rim & Trade Winds' },
  { id: 'route-andes-altitude', enTitle: 'Latin American Altitude' },
  { id: 'route-north-american-wilderness', enTitle: 'North American Wilderness' },
];

export function findOnRequestRouteSummary(id: string | undefined): OnRequestRouteSummary | undefined {
  if (!id) return undefined;
  return ON_REQUEST_ROUTE_INDEX.find((route) => route.id === id);
}
