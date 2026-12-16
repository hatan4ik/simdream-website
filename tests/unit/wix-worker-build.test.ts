import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path, { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { prepareOpenNextForWix } from '../../scripts/prepare-opennext-for-wix.mjs';
import { restoreUtf8Literals } from '../../scripts/wix-worker-charset.mjs';
import { findBrokenCookieImports } from '../../scripts/wix-worker-guards.mjs';
import { REPO_ROOT } from './_support/source';

// ---------------------------------------------------------------------------
// restoreUtf8Literals (Wix worker UTF-8 output)
// ---------------------------------------------------------------------------

describe('restoreUtf8Literals (Wix worker UTF-8 output)', () => {
  it('turns \\uXXXX escapes of Hebrew, Arabic and Cyrillic text back into the characters', () => {
    const escaped = String.raw`const t={he:"\u05e9\u05dc\u05d5\u05dd",ar:"\u0645\u0631\u062d\u0628\u0627",ru:"\u043f\u0440\u0438\u0432\u0435\u0442"};`;
    expect(restoreUtf8Literals(escaped)).toBe('const t={he:"שלום",ar:"مرحبا",ru:"привет"};');
  });

  it('is a no-op for ASCII-only source', () => {
    const source = 'export default { fetch(request) { return new Response("ok"); } };';
    expect(restoreUtf8Literals(source)).toBe(source);
  });

  it('leaves an escaped backslash followed by u alone, because that is literal text', () => {
    const source = String.raw`const literal="\\u05d0"; const pattern=/\\u05d0/;`;
    expect(restoreUtf8Literals(source)).toBe(source);
  });

  it('restores an escape after an even run of backslashes plus one real escape', () => {
    // `\\א` is a literal backslash followed by the character alef.
    expect(restoreUtf8Literals(String.raw`"\\\u05d0"`)).toBe(String.raw`"\\א"`);
  });

  it('keeps surrogate pairs, control characters and line separators escaped', () => {
    const source = String.raw`"\ud83d\ude80 \u0000 \u001b \u2028 \u2029 \ufeff \u007f \u0085"`;
    expect(restoreUtf8Literals(source)).toBe(source);
  });

  it('keeps regular expressions equivalent', () => {
    const restored = restoreUtf8Literals(String.raw`/[\u0590-\u05ff]+/u`);
    expect(restored).toBe(`/[${String.fromCharCode(0x0590)}-${String.fromCharCode(0x05ff)}]+/u`);
    // eslint-disable-next-line no-new-func
    const pattern = new Function(`return ${restored};`)() as RegExp;
    expect(pattern.test('שלום')).toBe(true);
    expect(pattern.test('hello')).toBe(false);
  });

  it('shrinks escaped multilingual source by roughly two thirds', () => {
    const text = 'מערכות סימולציה (ישראל) — טיסת חוויה בבואינג 737';
    const escaped = JSON.stringify(text).replace(
      /[\u0080-\uffff]/g,
      (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`
    );
    const restored = restoreUtf8Literals(escaped);
    expect(JSON.parse(restored)).toBe(text);
    expect(Buffer.byteLength(restored)).toBeLessThan(Buffer.byteLength(escaped) * 0.6);
  });
});

// ---------------------------------------------------------------------------
// findBrokenCookieImports (Wix worker bundle guard)
// ---------------------------------------------------------------------------

// Regression for the 2026-11-24 staging outage: @opennextjs/cloudflare 1.20.18 bundled the
// middleware `cookie` import without esbuild's node-mode flag, so `import_cookie.default`
// was undefined and every request that carried a Cookie header answered HTTP 500
// ("Cannot read properties of undefined (reading 'parse')").
describe('findBrokenCookieImports (Wix worker bundle guard)', () => {
  it('accepts the node-mode import that v1.31.1 shipped', () => {
    expect(findBrokenCookieImports('var import_cookie = __toESM(require_dist(), 1);')).toEqual([]);
  });

  it('accepts the same import after minification', () => {
    expect(findBrokenCookieImports('var import_cookie=__toESM(require_dist(),1),x=2;')).toEqual([]);
  });

  it('rejects the import without the flag (the v1.31.2 bundle)', () => {
    expect(findBrokenCookieImports('var import_cookie = __toESM(require_dist());')).toHaveLength(1);
  });

  it('rejects the minified form without the flag, whatever the wrapper is called', () => {
    expect(findBrokenCookieImports('var import_cookie=__toESM(require_dist2());')).toHaveLength(1);
  });

  it('reports every occurrence and ignores unrelated imports', () => {
    const source = [
      'var import_cookie = __toESM(require_dist());',
      'var import_other = __toESM(require_other());',
      'var import_cookie2 = __toESM(require_dist());',
    ].join('\n');
    expect(findBrokenCookieImports(source)).toHaveLength(2);
  });

  it('is a no-op for a bundle that does not import cookie', () => {
    expect(findBrokenCookieImports('export default { fetch() { return new Response("ok"); } };')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// wrangler.jsonc for the Wix-hosted Worker
// ---------------------------------------------------------------------------

/**
 * The Wix-hosted Worker is bundled with `wrangler deploy --dry-run` (npm run wix:build) and released
 * by the Wix CLI, so wrangler.jsonc configures only the bundle: no variables, secrets, bindings,
 * routes or edge rules. Wix hosting owns those, and every abuse control lives in application code
 * (SECURITY.md, "Edge controls on the Wix-hosted Worker"). A key added here would be a second,
 * unreviewed source of configuration; extend this pin only together with that section.
 */
function readWranglerConfig(): Record<string, unknown> {
  const file = path.join(REPO_ROOT, 'wrangler.jsonc');
  const { config, error } = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'));
  if (error) throw new Error(`wrangler.jsonc is not valid JSONC: ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`);
  return config as Record<string, unknown>;
}

describe('wrangler.jsonc for the Wix-hosted Worker', () => {
  const config = readWranglerConfig();

  it('declares only the minified bundle settings: no vars, secrets, bindings, routes or environments', () => {
    expect(Object.keys(config).sort()).toEqual(
      ['$schema', 'assets', 'compatibility_date', 'compatibility_flags', 'main', 'minify', 'name'].sort()
    );
  });

  it('binds only the static assets directory, as ASSETS', () => {
    expect(config.assets).toEqual({ directory: '.open-next/assets', binding: 'ASSETS' });
    expect(config.main).toBe('.open-next/worker.js');
    expect(config.minify).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// prepare-opennext-for-wix build script
// ---------------------------------------------------------------------------

// `scripts/prepare-opennext-for-wix.mjs` rewrites OpenNext's build output so the Wix Worker runner
// can load it. It is part of every `npm run wix:build`; these tests pin what it does to the files.

const PREPARE_SCRIPT = resolve(process.cwd(), 'scripts/prepare-opennext-for-wix.mjs');
const DURABLE_OBJECT_FILES = ['bucket-cache-purge.js', 'queue.js', 'sharded-tag-cache.js'];
const CLOUDFLARE_IMPORT = 'import { DurableObject } from "cloudflare:workers";';
const WORKER_FIXTURE = [
  'export { DOQueueHandler } from "./.build/durable-objects/queue.js";',
  'export { DOShardedTagCache } from "./.build/durable-objects/sharded-tag-cache.js";',
  'export { BucketCachePurge } from "./.build/durable-objects/bucket-cache-purge.js";',
  'export default { fetch() {} };',
  '',
].join('\n');

const workspaces: string[] = [];

function createWorkspace(options: { worker?: string | null; durableObjectSource?: (file: string) => string } = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'prepare-opennext-'));
  workspaces.push(root);
  const generated = join(root, '.open-next/.build/durable-objects');
  mkdirSync(generated, { recursive: true });
  for (const file of DURABLE_OBJECT_FILES) {
    const source = options.durableObjectSource?.(file) ?? `${CLOUDFLARE_IMPORT}\nexport class Handler extends DurableObject {}\n`;
    writeFileSync(join(generated, file), source);
  }
  if (options.worker !== null) writeFileSync(join(root, '.open-next/worker.js'), options.worker ?? WORKER_FIXTURE);
  return root;
}

function runPrepare(root: string) {
  return spawnSync(process.execPath, [PREPARE_SCRIPT], { cwd: root, encoding: 'utf8' });
}

/**
 * Runs `prepareOpenNextForWix` in-process while capping `FileHandle.write` to `bytesPerWrite`,
 * simulating a nearly full disk or slow device without spawning a child Node process.
 */
async function runWithShortWritesInProcess(root: string, bytesPerWrite: number): Promise<void> {
  const probe = await open(fileURLToPath(import.meta.url), 'r');
  const fileHandleProto = Object.getPrototypeOf(probe) as {
    write: (buffer: Buffer, offset: number, length: number, position: number) => Promise<{ bytesWritten: number; buffer: Buffer }>;
  };
  await probe.close();
  const originalWrite = fileHandleProto.write;
  fileHandleProto.write = function (buffer: Buffer, offset: number, length: number, position: number) {
    if (bytesPerWrite === 0) return Promise.resolve({ bytesWritten: 0, buffer });
    return originalWrite.call(this, buffer, offset, Math.min(length, bytesPerWrite), position);
  };
  try {
    await prepareOpenNextForWix(root);
  } finally {
    fileHandleProto.write = originalWrite;
  }
}

describe('prepare-opennext-for-wix', () => {
  afterEach(() => {
    for (const root of workspaces.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  // Keep 1 real Node CLI subprocess smoke to verify the import.meta.url CLI entrypoint & stdout.
  it('points the worker at a visible folder and replaces the Cloudflare base class (CLI subprocess smoke)', () => {
    const root = createWorkspace();
    const result = runPrepare(root);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('Normalized OpenNext optional Durable Object modules');

    const worker = readFileSync(join(root, '.open-next/worker.js'), 'utf8');
    expect(worker).toBe(WORKER_FIXTURE.replaceAll('./.build/durable-objects/', './durable-objects/'));

    for (const file of DURABLE_OBJECT_FILES) {
      const deployed = readFileSync(join(root, '.open-next/durable-objects', file), 'utf8');
      expect(deployed).toBe(
        'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }\nexport class Handler extends DurableObject {}\n'
      );
      // The generated copy is left as OpenNext wrote it.
      expect(readFileSync(join(root, '.open-next/.build/durable-objects', file), 'utf8')).toContain(CLOUDFLARE_IMPORT);
    }
  });

  it('writes a shorter worker without leaving bytes of the longer one behind', async () => {
    const root = createWorkspace();
    await prepareOpenNextForWix(root);
    const worker = readFileSync(join(root, '.open-next/worker.js'), 'utf8');
    expect(worker.endsWith('export default { fetch() {} };\n')).toBe(true);
    expect(worker.length).toBe(WORKER_FIXTURE.length - 3 * '.build/'.length);
  });

  it('keeps multi-byte text intact', async () => {
    const text = `// עברית, العربية, русский, 🛫\n${WORKER_FIXTURE}`;
    const root = createWorkspace({ worker: text });
    await prepareOpenNextForWix(root);
    expect(readFileSync(join(root, '.open-next/worker.js'), 'utf8')).toBe(
      text.replaceAll('./.build/durable-objects/', './durable-objects/')
    );
  });

  it('writes the whole file when the file system takes it in pieces', async () => {
    // A write may store fewer bytes than asked. Stopping after the first piece would exit 0 with a
    // truncated worker, which a release would then ship.
    const root = createWorkspace();
    await runWithShortWritesInProcess(root, 7);
    expect(readFileSync(join(root, '.open-next/worker.js'), 'utf8')).toBe(
      WORKER_FIXTURE.replaceAll('./.build/durable-objects/', './durable-objects/')
    );
    for (const file of DURABLE_OBJECT_FILES) {
      expect(readFileSync(join(root, '.open-next/durable-objects', file), 'utf8')).toContain(
        'export class Handler extends DurableObject {}'
      );
    }
  });

  it('fails when the file system accepts no more bytes', async () => {
    await expect(runWithShortWritesInProcess(createWorkspace(), 0)).rejects.toThrow('the rewritten file is incomplete');
  });

  it('leaves the worker untouched when the generated Durable Object folder is missing', async () => {
    const root = createWorkspace();
    rmSync(join(root, '.open-next/.build'), { recursive: true, force: true });
    await expect(prepareOpenNextForWix(root)).rejects.toThrow();
    expect(readFileSync(join(root, '.open-next/worker.js'), 'utf8')).toBe(WORKER_FIXTURE);
  });

  it('fails when the OpenNext worker is missing', async () => {
    await expect(prepareOpenNextForWix(createWorkspace({ worker: null }))).rejects.toThrow(/worker\.js/);
  });

  it('fails when the worker has no Durable Object imports to rewrite', async () => {
    const root = createWorkspace({ worker: 'export default { fetch() {} };\n' });
    await expect(prepareOpenNextForWix(root)).rejects.toThrow('Expected OpenNext Durable Object imports were not found in worker.js.');
    expect(readFileSync(join(root, '.open-next/worker.js'), 'utf8')).toBe('export default { fetch() {} };\n');
  });

  it('fails when a Durable Object module does not import the Cloudflare base class', async () => {
    await expect(
      prepareOpenNextForWix(
        createWorkspace({ durableObjectSource: (file) => (file === 'queue.js' ? 'export class Handler {}\n' : `${CLOUDFLARE_IMPORT}\n`) })
      )
    ).rejects.toThrow('Expected Cloudflare DurableObject import was not found in queue.js.');
  });
});
