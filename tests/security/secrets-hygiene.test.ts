import { execFileSync, spawnSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TEST_ADMIN, TEST_STRIPE } from '../support/test-env';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/**
 * The client bundle to scan: the sandboxed production build (`.next-test`, what the browser
 * suites and CI run against) when present, otherwise the developer's own `.next` build. The
 * CI quality job runs Vitest without building, so the scan skips there and runs instead in
 * the build job with REQUIRE_CLIENT_BUNDLE=1, where a missing build is a failure.
 */
const CLIENT_BUNDLE = ['.next-test', '.next'].map((dir) => join(ROOT, dir, 'static')).find((dir) => existsSync(dir));
const REQUIRE_CLIENT_BUNDLE = process.env.REQUIRE_CLIENT_BUNDLE === '1';
const MAX_SCANNED_BYTES = 5 * 1024 * 1024;

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function git(...args: string[]): string {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
  });
}

function isBinary(content: Buffer): boolean {
  return content.subarray(0, 8000).includes(0);
}

/** Names that only exist on the server; their presence in client code means a server module leaked into a bundle. */
const SERVER_ONLY_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'service_role',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'SENDGRID_API_KEY',
  'GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET',
  'GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN',
  'GOOGLE_PLACES_API_KEY',
  'GOOGLE_TRANSLATE_API_KEY',
  'ADMIN_PASSWORD',
  'ADMIN_USER',
  'requireSupabaseAdmin',
];

/** Shapes of real credentials. Lengths exclude documentation placeholders such as `sk_test_...`. */
const SECRET_SHAPES: Array<{ name: string; pattern: RegExp }> = [
  { name: 'Stripe secret key', pattern: /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/g },
  { name: 'Stripe webhook secret', pattern: /\bwhsec_[A-Za-z0-9]{16,}/g },
  { name: 'SendGrid API key', pattern: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g },
  { name: 'JWT (Supabase key)', pattern: /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/g },
  { name: 'Google API key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'AWS access key', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'GitHub token', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g },
  { name: 'Slack token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { name: 'Wix Headless API key', pattern: /\bIST\.eyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\b/g },
  { name: 'private key block', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
];

/** Deliberately fake, format-only values from the shared test harness. */
const KNOWN_TEST_FIXTURES = new Set<string>([TEST_STRIPE.secretKey, TEST_STRIPE.webhookSecret]);
/**
 * Test fixtures elsewhere must declare themselves fake in the value itself. Real
 * credentials are random strings and never contain these words.
 */
const DECLARED_FAKE = /simdream|fake|dummy|notareal/i;

function secretShapedValues(content: string): Array<{ name: string; value: string }> {
  return SECRET_SHAPES.flatMap(({ name, pattern }) =>
    [...content.matchAll(pattern)].map((match) => ({ name, value: match[0] }))
  ).filter(({ value }) => !KNOWN_TEST_FIXTURES.has(value) && !DECLARED_FAKE.test(value));
}

describe.skipIf(!CLIENT_BUNDLE && !REQUIRE_CLIENT_BUNDLE)('client bundle (.next-test/static or .next/static)', () => {
  const files = CLIENT_BUNDLE ? walk(CLIENT_BUNDLE) : [];
  const scripts = files.filter((file) => file.endsWith('.js'));

  it('exists and contains client JavaScript to scan', () => {
    expect(CLIENT_BUNDLE, 'no production build to scan: run npm run test:build first').toBeDefined();
    expect(scripts.length).toBeGreaterThan(0);
  });

  it.each(SERVER_ONLY_NAMES)('never references the server-only name %s', (name) => {
    const offenders = files.filter((file) => readFileSync(file, 'utf8').includes(name)).map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });

  // The blog corpus (lib/data/blog-posts.json) belongs to server components only. A
  // client component importing lib/data/blog-posts ships all 39 articles to every
  // browser and duplicates them in the Wix Worker (HTTP 413 on 2026-11-09).
  it('never ships the blog corpus to browsers', () => {
    const corpusRecord = /readingTimeMinutes["']?\s*:\s*\d/;
    const offenders = scripts.filter((file) => corpusRecord.test(readFileSync(file, 'utf8'))).map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });

  it.each(['sk_live_', 'sk_test_', 'rk_live_', 'whsec_'])('never contains the Stripe secret prefix %s', (prefix) => {
    const offenders = files.filter((file) => readFileSync(file, 'utf8').includes(prefix)).map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('never contains a secret-shaped value or the test admin password', () => {
    const findings = files.flatMap((file) => {
      const content = readFileSync(file, 'utf8');
      const shaped = SECRET_SHAPES.flatMap(({ name, pattern }) =>
        [...content.matchAll(pattern)].map((match) => `${relative(ROOT, file)}: ${name} ${match[0].slice(0, 12)}…`)
      );
      return content.includes(TEST_ADMIN.password) ? [...shaped, `${relative(ROOT, file)}: admin password`] : shaped;
    });
    expect(findings).toEqual([]);
  });

  it('ships no source maps to browsers', () => {
    expect(files.filter((file) => file.endsWith('.map')).map((file) => relative(ROOT, file))).toEqual([]);
  });
});

describe('next.config.mjs production hardening', () => {
  it('explicitly disables browser source maps, hides X-Powered-By, and strips non-error/warn console calls in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    try {
      const configUrl = new URL(`../../next.config.mjs?prod-check=${Date.now()}`, import.meta.url).href;
      const mod = (await import(configUrl)) as {
        default: {
          poweredByHeader?: boolean;
          productionBrowserSourceMaps?: boolean;
          compiler?: { removeConsole?: boolean | { exclude?: string[] } };
        };
      };
      expect(mod.default.poweredByHeader).toBe(false);
      expect(mod.default.productionBrowserSourceMaps).toBe(false);
      expect(mod.default.compiler?.removeConsole).toEqual({ exclude: ['error', 'warn'] });
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = previousNodeEnv;
    }
  });
});

describe('repository contents', () => {
  // Tracked files plus untracked files that are not ignored: everything a commit could include.
  const candidates = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter(Boolean);

  /**
   * A listed file's bytes, or null when it is not a regular file, is gone from the working tree or
   * is too large to scan. One descriptor serves the checks and the read, so the bytes that are
   * scanned are the bytes that were measured.
   */
  function scannableContent(file: string): Buffer | null {
    let descriptor: number;
    try {
      descriptor = openSync(join(ROOT, file), 'r');
    } catch (error) {
      // Listed by git but deleted in the working tree. Any other failure must fail the scan, not shrink it.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
    try {
      const stats = fstatSync(descriptor);
      return stats.isFile() && stats.size <= MAX_SCANNED_BYTES ? readFileSync(descriptor) : null;
    } finally {
      closeSync(descriptor);
    }
  }

  it('lists committable files to scan, and can read them', () => {
    expect(candidates).toContain('package.json');
    expect(scannableContent('package.json')?.length).toBeGreaterThan(0);
    expect(scannableContent('tests')).toBeNull();
    expect(scannableContent('no-such-file.txt')).toBeNull();
  });

  it('contains no secret-shaped credential in any committable file', () => {
    const findings = candidates.flatMap((file) => {
      const content = scannableContent(file);
      if (content === null || isBinary(content)) return [];
      return secretShapedValues(content.toString('utf8')).map(({ name, value }) => `${file}: ${name} ${value.slice(0, 12)}…`);
    });
    expect(findings).toEqual([]);
  });

  it('git-ignores all local secret and credential paths so they cannot be committed', () => {
    const files = [
      '.env',
      '.env.local',
      '.env.production',
      '.env.staging',
      '.env.production.local',
      '.env.development.local',
      '.envrc',
      '.npmrc',
      'private.pem',
      'deploy.key',
      'certificate.p12',
      'service-account.json',
    ];
    const result = spawnSync('git', ['check-ignore', '--no-index', ...files], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
    });
    expect(result.status, result.stderr).toBe(0);
    const ignored = new Set(result.stdout.split(/\r?\n/).filter(Boolean));
    for (const file of files) {
      expect(ignored.has(file), `${file} must be git-ignored`).toBe(true);
    }
  });

  it('does not track .env.local', () => {
    expect(git('ls-files', '--', '.env.local').trim()).toBe('');
  });

  it('keeps the .env.example template trackable and free of real values', () => {
    const result = spawnSync('git', ['check-ignore', '--quiet', '--no-index', '.env.example'], {
      cwd: ROOT,
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
    });
    expect(result.status).toBe(1);
    expect(secretShapedValues(readFileSync(join(ROOT, '.env.example'), 'utf8'))).toEqual([]);
  });
});
