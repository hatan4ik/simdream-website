import { vi } from 'vitest';

/** Stubs every key/value entry via `vi.stubEnv` (restored by `vi.unstubAllEnvs()`). */
export function stubEnv(vars: Readonly<Record<string, string>>): void {
  for (const [key, value] of Object.entries(vars)) vi.stubEnv(key, value);
}

/** Sets every named env var to `''` via `vi.stubEnv` (restored by `vi.unstubAllEnvs()`). */
export function clearEnv(keys: readonly string[]): void {
  for (const key of keys) vi.stubEnv(key, '');
}
