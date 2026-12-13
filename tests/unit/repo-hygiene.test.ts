import { lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncAgentConfigs } from '@/scripts/sync-agent-configs';
import { evaluateAudit } from '../../scripts/audit-gate.mjs';
import { REPO_ROOT } from './_support/source';

// ---------------------------------------------------------------------------
// Dual-agent config sync (.agents <-> .claude)
// ---------------------------------------------------------------------------

describe('dual-agent config sync (.agents <-> .claude)', () => {
  it('keeps Antigravity and Claude Code rules and SimDream-owned skills strictly in sync with zero symlinks', () => {
    const result = syncAgentConfigs(REPO_ROOT, true);
    expect(result.rules).toContain('simdream-copy-i18n');
    expect(result.skills).toEqual([
      'simdream-copy-i18n',
      'simdream-marketing-art-direction',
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
    for (const skill of ['simdream-copy-i18n', 'simdream-marketing-art-direction']) {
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
});
