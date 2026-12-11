import 'server-only';

import type { Language } from './languages';
import {
  resolveNamespaceCopy,
  type CopyNamespace,
  type NamespaceCopyMap,
} from './namespace-registry';

/**
 * Resolves a single language's copy dictionary for a registered namespace on the server
 * for SSR first paint, keeping the other 6 languages out of the browser bundle.
 */
export function getServerNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): NamespaceCopyMap[K] {
  return resolveNamespaceCopy(namespace, language);
}
