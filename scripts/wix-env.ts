import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';

let serverOnlyStubRegistered = false;

/**
 * Lets Node/tsx CLI scripts import `lib/wix/*` modules that carry `import 'server-only'`
 * (Next.js resolves that marker at build time; Vitest uses `tests/support/server-only-stub.ts`).
 */
function ensureServerOnlyStub(): void {
  if (serverOnlyStubRegistered) return;
  serverOnlyStubRegistered = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'server-only') {
        return { url: 'data:text/javascript,export{}', shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
}

/** Loads only explicitly requested local Wix values, without logging any values. */
export function loadWixLocalEnv(keys: readonly string[]): void {
  ensureServerOnlyStub();
  let text = '';
  try {
    text = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
  } catch {
    return;
  }

  for (const line of text.split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || !keys.includes(match[1]) || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}
