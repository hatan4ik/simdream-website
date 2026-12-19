import { getDefaultConsentStore } from './store';
import type { OptionalConsentCategory } from './types';

/**
 * Runs `onGranted` only when the visitor has explicitly consented to `category`
 * (and that category is active in `CONSENT_CATEGORIES_IN_USE`).
 * Returns `true` if executed immediately, `false` otherwise.
 */
export function whenConsented(
  category: OptionalConsentCategory,
  onGranted: () => void,
  store = getDefaultConsentStore()
): boolean {
  if (!store.hasConsent(category)) return false;
  onGranted();
  return true;
}
