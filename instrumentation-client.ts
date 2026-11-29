import { KeployCapture } from '@keploy/capture-sdk';
import {
  buildKeployCaptureConfig,
  isAllowedKeployHost,
} from '@/lib/testing/keploy-capture';

/**
 * Earliest Next.js 16 browser entry point (runs before React hydration/mount).
 *
 * When `NEXT_PUBLIC_KEPLOY_INGEST_KEY` is set on a local or staging host,
 * `KeployCapture.init()` patches `fetch`/`XHR` synchronously before `rrweb`
 * finishes loading and before any component triggers initial API calls.
 * When unset (production and CI), `next.config.mjs` aliases `@keploy/capture-sdk`
 * to a no-op stub so zero capture code ships to browsers.
 */
try {
  const apiKey = process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY?.trim();
  if (apiKey && typeof window !== 'undefined' && isAllowedKeployHost(window.location.hostname)) {
    void KeployCapture.init(buildKeployCaptureConfig(apiKey)).catch((err: unknown) => {
      console.warn('Keploy UI capture did not start:', err);
    });
  }
} catch (err: unknown) {
  console.warn('Keploy UI capture initialization failed:', err);
}
