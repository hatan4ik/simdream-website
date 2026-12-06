/**
 * Consent management: pure logic and the browser store. UI lives in components/consent.
 * Nothing here loads or enables a tracker; see docs/modules/cookie-consent.md.
 */
import { getDefaultConsentStore, type ConsentChoices } from './store';
import type { ConsentRecord } from './types';

export * from './config';
export * from './types';
export {
  consentExpiresAt,
  consentMode,
  createConsentRecord,
  isCategoryAllowed,
  isConsentCurrent,
  optionalCategoriesInUse,
  parseConsentRecord,
  serializeConsentRecord,
  type ConsentMode,
} from './record';
export {
  createConsentStore,
  getDefaultConsentStore,
  resolveBrowserStorage,
  type ConsentChoices,
  type ConsentStore,
  type StorageLike,
} from './store';
export {
  closeConsentSettings,
  isConsentSettingsOpen,
  openConsentSettings,
  subscribeConsentSettings,
} from './settings-ui';

/** The current decision, or `null` (none, outdated, expired). */
export const getConsent = (): ConsentRecord | null => getDefaultConsentStore().getConsent();
export const subscribe = (listener: () => void): (() => void) => getDefaultConsentStore().subscribe(listener);
export const acceptAll = (): ConsentRecord => getDefaultConsentStore().acceptAll();
export const rejectNonEssential = (): ConsentRecord => getDefaultConsentStore().rejectNonEssential();
export const savePreferences = (choices: ConsentChoices): ConsentRecord => getDefaultConsentStore().savePreferences(choices);
export const acknowledge = (): ConsentRecord => getDefaultConsentStore().acknowledge();
