/**
 * No-op build-time stub aliased in place of `@keploy/capture-sdk` whenever
 * `NEXT_PUBLIC_KEPLOY_INGEST_KEY` is unset (production and sandboxed CI builds),
 * keeping zero SDK bytes and zero source maps in customer bundles.
 */
export const KeployCapture = {
  init: (): Promise<null> => Promise.resolve(null),
};
