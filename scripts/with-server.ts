import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { SERVER_SANDBOX_ENV } from '../tests/support/test-env';

/**
 * Starts a sandboxed production server (`next start`, all external secrets blank, seeded
 * in-memory store), waits until it answers, runs a command against it, then stops it.
 *
 *   tsx scripts/with-server.ts --port 3304 -- tsx tests/load/smoke.ts
 *
 * The command receives BASE_URL and PW_PORT. The exit code is the command's.
 */
const USAGE = 'Usage: tsx scripts/with-server.ts [--port N] -- <command> [...args]';
let parsed: ReturnType<typeof parseArgs>;
try {
  parsed = parseArgs({
    args: process.argv.slice(2),
    options: { port: { type: 'string', default: '3304' } },
    allowPositionals: true,
    strict: true,
    tokens: true,
  });
} catch {
  console.error(USAGE);
  process.exit(2);
}
const tokens = parsed.tokens ?? [];
const terminatorIndex = tokens.findIndex((token) => token.kind === 'option-terminator');
const commandArgs =
  terminatorIndex >= 0
    ? tokens
        .slice(terminatorIndex + 1)
        .filter((token): token is Extract<typeof token, { kind: 'positional' }> => token.kind === 'positional')
        .map((token) => token.value)
    : [];
if (commandArgs.length === 0) {
  console.error(USAGE);
  process.exit(2);
}
const port = Number(parsed.values.port);
const [command, ...args] = commandArgs;
const baseUrl = `http://127.0.0.1:${port}`;

const server = spawn('npx', ['next', 'start', '-p', String(port), '-H', '127.0.0.1'], {
  env: { ...process.env, ...SERVER_SANDBOX_ENV },
  stdio: ['ignore', 'ignore', 'inherit'],
  detached: true,
});

function stopServer(): void {
  // Kill the whole process group: npx spawns next as a child.
  if (server.pid) {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
}
process.on('exit', stopServer);
process.on('SIGINT', () => process.exit(130));

async function waitUntilReady(timeoutMs = 120_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`next start exited early with code ${server.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/packages`, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await sleep(500);
  }
  throw new Error(`Server on ${baseUrl} did not become ready within ${timeoutMs / 1000}s`);
}

try {
  await waitUntilReady();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const result = spawnSync(command, args, {
  stdio: 'inherit',
  env: { ...process.env, BASE_URL: baseUrl, PW_PORT: String(port), LHCI_BASE_URL: baseUrl },
});
process.exit(result.status ?? 1);
