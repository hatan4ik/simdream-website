export interface SlotsApiUrlInput {
  date: string;
  packageId: string;
  duration: number;
  addonIds?: readonly string[];
  includeEfficiency: boolean;
}

/** Builds the package-specific availability request without interpolating untrusted query text. */
export function buildSlotsApiUrl({ date, packageId, duration, addonIds, includeEfficiency }: SlotsApiUrlInput): string {
  const params = new URLSearchParams({ date, packageId, duration: String(duration) });
  if (addonIds?.length) params.set('addonIds', addonIds.join(','));
  if (includeEfficiency) params.set('includeEfficiency', 'true');
  return `/api/slots?${params.toString()}`;
}
