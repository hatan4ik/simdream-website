import { spawnSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertHttpsWixUrl } from '@/scripts/record-wix-release';
import { syncAgentConfigs } from '@/scripts/sync-agent-configs';
import { AUDIT_TARGETS, evaluateAudit, mergeAuditReports } from '../../scripts/audit-gate.mjs';
import { expected, violations, hm, qaDates, israelMinutes, toDate, toHm } from '../../scripts/booking-qa/oracle.mjs';
import { checkSecurityHeaders } from '../../scripts/staging-suites/live-api-and-routes.mjs';
import { STAGING_ORIGIN, assertStagingUrl, isProductionOrigin, resolveStagingBaseUrl } from '../../scripts/staging-suites/shared.mjs';
import { REPO_ROOT } from './_support/source';

// ---------------------------------------------------------------------------
// Dual-agent config sync (.agents <-> .claude)
// ---------------------------------------------------------------------------

describe('dual-agent config sync (.agents <-> .claude)', () => {
  it('keeps Antigravity and Claude Code rules and SimDream-owned skills strictly in sync with zero symlinks', () => {
    const result = syncAgentConfigs(REPO_ROOT, true);
    expect(result.rules).toContain('simdream-copy-i18n');
    expect(result.skills).toEqual([
      'simdream-chief-pilot',
      'simdream-copy-i18n',
      'simdream-marketing-art-direction',
      'simdream-wave-audit',
    ]);
    expect(result.drifts).toEqual([]);
  });

  it('emits harness-native frontmatter for Antigravity (.agents/rules) and Claude Code (.claude/rules)', () => {
    const agyRule = readFileSync(path.join(REPO_ROOT, '.agents/rules/simdream-copy-i18n.md'), 'utf8');
    const claudeRule = readFileSync(path.join(REPO_ROOT, '.claude/rules/simdream-copy-i18n.md'), 'utf8');

    expect(agyRule).toMatch(/^---\ntrigger: glob\ndescription: .+\nglobs: ".+"\n---/);
    expect(agyRule).toContain('NEVER hand-edit `public/data/i18n/*.json`');

    expect(claudeRule).toMatch(/^---\npaths:\n  - "lib\/i18n\/\*\*"/);
    expect(claudeRule).not.toContain('trigger: glob');
    expect(claudeRule).toContain('NEVER hand-edit `public/data/i18n/*.json`');
  });

  it('stores SimDream-owned Claude skills as real directories rather than symlinks', () => {
    for (const skill of ['simdream-copy-i18n', 'simdream-marketing-art-direction', 'simdream-wave-audit']) {
      const skillDir = path.join(REPO_ROOT, '.claude/skills', skill);
      const stat = lstatSync(skillDir);
      expect(stat.isSymbolicLink()).toBe(false);
      expect(stat.isDirectory()).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Playwright Docker image & runner parity
// ---------------------------------------------------------------------------

function readInstalledPlaywrightVersion(): string {
  const lockfile = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package-lock.json'), 'utf8')) as {
    packages?: Record<string, { version?: string }>;
  };
  const version = lockfile.packages?.['node_modules/@playwright/test']?.version;
  expect(version, 'node_modules/@playwright/test version in package-lock.json').toMatch(/^\d+\.\d+\.\d+$/);
  return version!;
}

describe('Playwright Docker image & runner parity', () => {
  const installedVersion = readInstalledPlaywrightVersion();

  it('keeps package.json Docker Playwright tags aligned with @playwright/test in package-lock.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const dockerScripts = Object.entries(pkg.scripts ?? {}).filter(([, cmd]) =>
      cmd.includes('mcr.microsoft.com/playwright:')
    );
    expect(dockerScripts.length).toBeGreaterThanOrEqual(2);
    for (const [name, cmd] of dockerScripts) {
      const matches = [...cmd.matchAll(/mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-/g)];
      expect(matches.length, `package.json script ${name}`).toBeGreaterThan(0);
      for (const match of matches) {
        expect(match[1], `package.json script ${name}`).toBe(installedVersion);
      }
    }
  });

  it('keeps scripts/booking-qa/run.sh Playwright Docker tag aligned with package-lock.json', () => {
    const runSh = readFileSync(path.join(REPO_ROOT, 'scripts/booking-qa/run.sh'), 'utf8');
    const matches = [...runSh.matchAll(/mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-/g)];
    expect(matches.length).toBeGreaterThan(0);
    for (const match of matches) {
      expect(match[1], 'scripts/booking-qa/run.sh').toBe(installedVersion);
    }
  });

  it('keeps scripts/ci-runner/Dockerfile Playwright version aligned with package-lock.json', () => {
    const dockerfile = readFileSync(path.join(REPO_ROOT, 'scripts/ci-runner/Dockerfile'), 'utf8');
    const matches = [...dockerfile.matchAll(/\bplaywright@(\d+\.\d+\.\d+)\b/g)];
    expect(matches.length).toBeGreaterThan(0);
    for (const match of matches) {
      expect(match[1], 'scripts/ci-runner/Dockerfile').toBe(installedVersion);
    }
  });
});

// ---------------------------------------------------------------------------
// npm audit gate
// ---------------------------------------------------------------------------

const advisory = (id: string, severity: string, name = 'picomatch') => ({
  source: 1,
  name,
  title: `${name} problem`,
  url: `https://github.com/advisories/${id}`,
  severity,
});
const auditReport = (...via: object[]) => ({ vulnerabilities: { picomatch: { via }, fdir: { via: ['picomatch'] } } });
const AUDIT_EXCEPTIONS = [{ advisory: 'GHSA-aaaa-aaaa-aaaa', reason: 'dev only', expires: '2026-12-17' }];

describe('audit gate', () => {
  it('lets the one excepted advisory through before it expires', () => {
    const result = evaluateAudit(auditReport(advisory('GHSA-aaaa-aaaa-aaaa', 'high')), '2026-11-17', AUDIT_EXCEPTIONS);
    expect(result.ok).toBe(true);
    expect(result.excused).toHaveLength(1);
  });

  it('still blocks any other high advisory', () => {
    const result = evaluateAudit(
      auditReport(advisory('GHSA-aaaa-aaaa-aaaa', 'high'), advisory('GHSA-bbbb-bbbb-bbbb', 'critical', 'other')),
      '2026-11-17',
      AUDIT_EXCEPTIONS
    );
    expect(result.ok).toBe(false);
    expect(result.blocking[0]).toContain('GHSA-bbbb-bbbb-bbbb');
  });

  it('ignores moderate advisories like npm audit --audit-level=high does', () => {
    expect(evaluateAudit(auditReport(advisory('GHSA-cccc-cccc-cccc', 'moderate')), '2026-11-17', []).ok).toBe(true);
  });

  it('fails once the exception has expired', () => {
    const result = evaluateAudit(auditReport(advisory('GHSA-aaaa-aaaa-aaaa', 'high')), '2026-12-18', AUDIT_EXCEPTIONS);
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('expired');
  });

  it('fails when the excepted advisory is gone, so the exception gets deleted', () => {
    const result = evaluateAudit(auditReport(), '2026-11-17', AUDIT_EXCEPTIONS);
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('no longer matches');
  });

  it('audits both root and the Wix CLI app and prefixes sub-package advisories with their target label', () => {
    expect(AUDIT_TARGETS.map((t) => t.dir)).toEqual(['.', 'wix-apps/sim-dream-birthday-pricing']);
    const combined = mergeAuditReports([
      { label: 'root', report: auditReport() },
      {
        label: 'wix-apps/sim-dream-birthday-pricing',
        report: auditReport(advisory('GHSA-dddd-dddd-dddd', 'high', 'tar')),
      },
    ]);
    const result = evaluateAudit(combined, '2026-11-17', []);
    expect(result.ok).toBe(false);
    expect(result.blocking).toEqual(['high GHSA-dddd-dddd-dddd wix-apps/sim-dream-birthday-pricing:tar: tar problem']);
  });

  it('fails closed when npm audit returns an error envelope or omits vulnerabilities', () => {
    expect(() =>
      mergeAuditReports([{ label: 'root', report: { error: { code: 'ENOAUDIT', summary: 'registry error' } } }])
    ).toThrow(/npm audit \(root\) failed: registry error/);
    expect(() =>
      mergeAuditReports([{ label: 'root', report: { message: 'offline' } }])
    ).toThrow(/npm audit \(root\) failed: offline/);
    expect(() =>
      mergeAuditReports([{ label: 'root', report: null }])
    ).toThrow(/npm audit \(root\) failed: missing vulnerabilities object/);
  });
});

// ---------------------------------------------------------------------------
// Booking QA oracle & testbed hygiene
// ---------------------------------------------------------------------------

const BOOKING_QA_DIR = path.join(REPO_ROOT, 'scripts/booking-qa');
const STAGING = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

describe('booking QA oracle', () => {
  it('steps an empty Thursday by duration + 15 inside Wix hours', () => {
    const starts = expected('2026-12-17', 'pkg-captain-60', []).map(hm);
    expect(starts[0]).toBe('10:00');
    expect(starts[1]).toBe('11:15');
    expect(starts.at(-1)).toBe('20:00');
  });

  it('keeps 15 minutes of turnaround around a booking', () => {
    const booking = [{ s: 720, e: 780, svc: '4d52163a' }];
    const starts = expected('2026-12-17', 'pkg-captain-60', booking).map(hm);
    expect(starts).toContain('10:00');
    expect(starts).not.toContain('12:00');
    expect(starts).toContain('13:15');
    expect(violations('2026-12-17', 'pkg-captain-60', '13:05', booking)).not.toEqual([]);
  });

  it('offers the 45-minute promotion only Sunday to Tuesday', () => {
    expect(expected('2026-12-16', 'pkg-promo-45', [])).toEqual([]);
    expect(expected('2026-12-15', 'pkg-promo-45', []).map(hm)[0]).toBe('10:00');
  });

  it('reads Israel time in winter and in summer', () => {
    expect(israelMinutes('2026-12-17T10:00:00Z')).toBe(12 * 60);
    expect(israelMinutes('2027-07-01T10:00:00Z')).toBe(13 * 60);
  });

  it('builds an inclusive date range', () => {
    expect(qaDates('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('validates HH:MM times (accepting 24:00, rejecting 24:01+) and calendar YYYY-MM-DD dates', () => {
    expect(toHm('09:30')).toBe('09:30');
    expect(toHm('24:00')).toBe('24:00');
    expect(toHm('24:01')).toBeNull();
    expect(toHm('24:30')).toBeNull();
    expect(toHm('25:00')).toBeNull();
    expect(toHm('9:30')).toBeNull();
    expect(toDate('2026-12-17')).toBe('2026-12-17');
    expect(toDate('2026-12-9')).toBeNull();
    expect(toDate('2026-02-30')).toBeNull();
    expect(toDate('2026-13-01')).toBeNull();
  });

  it('sweep.mjs rejects mistyped dates/packages and refuses to overwrite corrupt JSON', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'booking-qa-sweep-'));
    try {
      const sweep = path.join(BOOKING_QA_DIR, 'sweep.mjs');
      const out = path.join(dir, 'slots.json');

      const badDate = spawnSync(process.execPath, [sweep, out, '2026-12-9', 'pkg-captain-60'], { encoding: 'utf8' });
      expect(badDate.status).toBe(2);
      expect(badDate.stderr).toContain('invalid date');

      const badPkg = spawnSync(process.execPath, [sweep, out, '2026-12-17', 'captains-command-60'], { encoding: 'utf8' });
      expect(badPkg.status).toBe(2);
      expect(badPkg.stderr).toContain('unknown packageId');

      writeFileSync(out, '{corrupt json', 'utf8');
      const corrupt = spawnSync(process.execPath, [sweep, out, '2026-12-17', 'pkg-captain-60'], { encoding: 'utf8' });
      expect(corrupt.status).not.toBe(0);
      expect(readFileSync(out, 'utf8')).toBe('{corrupt json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('booking QA testbed hygiene', () => {
  const files = readdirSync(BOOKING_QA_DIR).filter((f) => /\.(mjs|ts|sh)$/.test(f));
  const plans = readdirSync(path.join(BOOKING_QA_DIR, 'plans')).map((f) => path.join('plans', f));

  it.each(files)('%s talks to the staging host only', (f) => {
    const hosts = readFileSync(path.join(BOOKING_QA_DIR, f), 'utf8').match(/https:\/\/[a-z0-9.-]+\.[a-z]+/g) ?? [];
    expect(hosts.filter((h) => h !== STAGING && h !== 'https://www.wixapis.com')).toEqual([]);
  });

  it.each([...files, ...plans])('%s carries no e-mail address or gift card code', (f) => {
    const text = readFileSync(path.join(BOOKING_QA_DIR, f), 'utf8');
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
    expect(text).not.toMatch(/\b[A-Z0-9]{16}\b/);
  });
});

// ---------------------------------------------------------------------------
// Release ledger, staging host guards & cutover workflow contracts
// ---------------------------------------------------------------------------

describe('release origin guards, security headers & cutover workflows', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('validates HTTPS Wix/SimDream release origins and rejects malformed or foreign URLs', () => {
    for (const [input, out] of [
      [STAGING_ORIGIN, STAGING_ORIGIN],
      ['https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/', 'https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'],
      ['https://simdream.co.il', 'https://simdream.co.il'],
      ['https://www.simdream.co.il/', 'https://www.simdream.co.il'],
      ['https://WWW.SIMDREAM.CO.IL', 'https://www.simdream.co.il'],
    ] as const) expect(assertHttpsWixUrl(input)).toBe(out);
    for (const bad of ['http://simdream.co.il', 'http://www.simdream.co.il', 'https://simdream.co.il/book', 'https://simdream.co.il/?x=1', 'https://simdream.co.il/#top', 'https://simdream.co.il:8443', 'https://user@simdream.co.il', 'https://evil-simdream.co.il', 'https://simdream.co.il.evil.com', 'https://wix-site-host.com', 'https://.wix-site-host.com', 'https://example.com']) {
      expect(() => assertHttpsWixUrl(bad), bad).toThrow();
    }
  });

  it('enforces staging/production host locks and host-aware checkSecurityHeaders', async () => {
    for (const [url, isProd] of [['https://simdream.co.il', true], ['https://www.simdream.co.il/', true], ['https://WWW.SIMDREAM.CO.IL/en/book', true], ['http://simdream.co.il', false], [STAGING_ORIGIN, false], ['https://staging.simdream.co.il', false], ['not-a-url', false], ['', false]] as const) {
      expect(isProductionOrigin(url), url).toBe(isProd);
    }
    vi.stubEnv('ALLOW_PROD_VERIFY', '');
    expect([assertStagingUrl(), assertStagingUrl(STAGING_ORIGIN)]).toEqual([STAGING_ORIGIN, STAGING_ORIGIN]);
    expect(() => assertStagingUrl('https://simdream.co.il')).toThrow(/ALLOW_PROD_VERIFY=1/);
    vi.stubEnv('ALLOW_PROD_VERIFY', 'true');
    expect(() => assertStagingUrl('https://simdream.co.il')).toThrow(/ALLOW_PROD_VERIFY=1/);
    vi.stubEnv('ALLOW_PROD_VERIFY', '1');
    expect([assertStagingUrl('https://simdream.co.il'), assertStagingUrl('https://www.simdream.co.il/')]).toEqual(['https://simdream.co.il', 'https://www.simdream.co.il']);
    for (const bad of ['http://simdream.co.il', 'https://example.com', 'https://other-site.wix-site-host.com']) expect(() => assertStagingUrl(bad)).toThrow(/only the staging site/);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => { throw new Error('process.exit'); }) as never);
    expect(resolveStagingBaseUrl(STAGING_ORIGIN)).toBe(STAGING_ORIGIN);
    expect(() => resolveStagingBaseUrl('https://www.simdream.co.il')).toThrow('process.exit');
    expect(exitSpy).toHaveBeenCalledWith(2);
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('Refusing to run against production'));

    const BASE = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'strict-transport-security': 'max-age=63072000; includeSubDomains', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'; connect-src 'self' https://www.wixapis.com", 'x-simdream-release': 'v1.97.0' };
    const runHdr = async (origin: string, headers: Record<string, string>) => {
      const recorded: Array<{ group: string; name: string; ok: boolean; detail: string }> = [];
      await checkSecurityHeaders(origin, {}, { cookieHeader: 'simdream_smoke=1', pauseMs: 0, sleep: async () => undefined, requestGet: async () => ({ status: () => 200, headers: () => headers }), record: (group: string, name: string, ok: boolean, detail: string) => recorded.push({ group, name, ok, detail }) });
      return recorded[0];
    };
    expect(await runHdr(STAGING_ORIGIN, { ...BASE, 'x-robots-tag': 'noindex, nofollow' })).toMatchObject({ ok: true });
    expect(await runHdr(STAGING_ORIGIN, BASE)).toMatchObject({ ok: false });
    for (const prod of ['https://simdream.co.il', 'https://www.simdream.co.il']) {
      expect(await runHdr(prod, BASE)).toMatchObject({ ok: true });
      expect(await runHdr(prod, { ...BASE, 'x-robots-tag': 'noindex, nofollow' })).toMatchObject({ ok: false });
    }
  });

  it('verifies cutover workflows, wix-deploy-smoke.sh syntax, and .env.example invariants', () => {
    const releaseWf = readFileSync(path.join(REPO_ROOT, '.github/workflows/wix-release.yml'), 'utf8');
    const pattern = releaseWf.match(/grep -Eo '([^']+)'/)![1]!;
    for (const [sample, out] of [[`Published at ${STAGING_ORIGIN}`, STAGING_ORIGIN], ['Published at https://simdream.co.il/', 'https://simdream.co.il'], ['Published at https://www.simdream.co.il/en', 'https://www.simdream.co.il']] as const) {
      const r = spawnSync('grep', ['-Eo', pattern], { input: `${sample}\n`, encoding: 'utf8' });
      expect([r.status, r.stdout.trim()]).toEqual([0, out]);
    }
    expect(releaseWf).toContain('site_url: ${{ steps.wix.outputs.url }}');
    expect(releaseWf).toContain('STAGING_BASE_URL: ${{ needs.publish.outputs.site_url }}');
    expect(releaseWf).toContain('ALLOW_PROD_VERIFY:');
    const loyaltyWf = readFileSync(path.join(REPO_ROOT, '.github/workflows/loyalty-maintenance.yml'), 'utf8');
    expect(loyaltyWf).not.toContain("cron: '23 * * * *'");
    for (const token of [
      `vars.WIX_LOYALTY_SITE_URL || '${STAGING_ORIGIN}'`,
      "cron: '41 */6 * * *'",
      '--max-time 60',
      '/api/wix/loyalty/sweep',
      'failedCount',
      'emailFailedCount',
      'hasMore',
      'WIX_LOYALTY_CRON_SECRET is missing on main',
    ]) expect(loyaltyWf).toContain(token);

    const smokePath = path.join(REPO_ROOT, 'scripts/wix-deploy-smoke.sh');
    expect(spawnSync('bash', ['-n', smokePath], { encoding: 'utf8' }).status).toBe(0);
    const smoke = readFileSync(smokePath, 'utf8');
    expect(smoke).toContain('consentAccepted: true');
    expect(smoke).toContain('/api/offers/capabilities');
    expect(smoke).toContain('birthdayDiscountEnforceable');

    const verifyStaging = readFileSync(path.join(REPO_ROOT, 'scripts/verify-staging-content.mjs'), 'utf8');
    expect(verifyStaging).toContain('../lib/legal/versions.ts');
    expect(verifyStaging).toContain('LEGAL_DOCUMENT_VERSION');
    expect(verifyStaging).toContain('CONSENT_VERSION');
    expect(verifyStaging).toContain('consentAccepted: true');

    const envEx = readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8');
    expect(envEx).toMatch(/^SIMDREAM_SITE_ORIGIN=$/m);
    expect(envEx).toContain('/api/wix/loyalty/reconcile-holds');
    expect(envEx).toContain('/api/loyalty/account');
  });
});
