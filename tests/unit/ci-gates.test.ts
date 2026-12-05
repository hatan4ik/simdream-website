import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
const reportBlock = workflow.split('      - name: Fail closed if any required verification gate failed\n')[1];
const reportScript = reportBlock
  ?.split('        run: |\n')[1]
  ?.split('      # Writes test-results/quality-report.md')[0]
  ?.replace(/^          /gm, '');

const alwaysRequiredGates = ['RELEASE_INTEGRITY', 'QUALITY', 'SECRET_SCAN', 'BUILD'] as const;
const prGates = ['WIX_BUNDLE', 'E2E', 'WEB_QUALITY'] as const;
const crossBrowserGates = ['E2E_CROSS_BROWSER', 'LIGHTHOUSE'] as const;
const allGates = [...alwaysRequiredGates, ...prGates, ...crossBrowserGates] as const;

type GateCase = { id: string; env: Record<string, string> };

const shellQuote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;

function baseEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    EVENT_NAME: 'pull_request',
    CROSS_BROWSER: 'false',
    FAST_PATH: 'false',
    DOCS_ONLY: 'false',
    ...Object.fromEntries(alwaysRequiredGates.map((gate) => [gate, 'success'])),
    ...Object.fromEntries(prGates.map((gate) => [gate, 'success'])),
    ...Object.fromEntries(crossBrowserGates.map((gate) => [gate, 'skipped'])),
    ...overrides,
  };
}

/** Runs every gate scenario in a single real bash process so the full matrix executes in milliseconds. */
function runGateBatch(cases: GateCase[]): Record<string, number> {
  if (!reportScript) throw new Error('Cannot find the CI report gate script');
  const scriptLines = ['check_gate() (', reportScript, ')'];
  for (const { id, env } of cases) {
    const assignments = Object.entries(baseEnv(env))
      .map(([key, value]) => `${key}=${shellQuote(value)}`)
      .join(' ');
    scriptLines.push(`if ( ${assignments} check_gate ) >/dev/null 2>&1; then echo ${shellQuote(`${id}:0`)}; else echo ${shellQuote(`${id}:1`)}; fi`);
  }
  const result = spawnSync('bash', ['-c', scriptLines.join('\n')], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Batched bash harness failed (${result.status}): ${result.stderr}`);
  }
  const outcomes: Record<string, number> = {};
  for (const line of result.stdout.trim().split('\n')) {
    if (!line) continue;
    const separator = line.lastIndexOf(':');
    outcomes[line.slice(0, separator)] = Number(line.slice(separator + 1));
  }
  return outcomes;
}

function jobBlock(name: string): string {
  const block = workflow.split(`  ${name}:\n`)[1]?.split(/\n  [\w-]+:\n/)[0];
  if (!block) throw new Error(`Cannot find job "${name}" in .github/workflows/ci.yml`);
  return block;
}

describe('CI verification gates', () => {
  it('enforces the normal PR, cross-browser PR, push:main, fast-path, docs-only, and dispatch gate contracts fail-closed', () => {
    const cases: GateCase[] = [];
    const expectPass: string[] = [];
    const expectFail: string[] = [];

    const addCase = (id: string, env: Record<string, string>, shouldPass: boolean) => {
      cases.push({ id, env });
      (shouldPass ? expectPass : expectFail).push(id);
    };

    // 1. Normal PR (no cross-browser label): Chromium E2E + web-quality + wix-bundle required; cross-browser skipped.
    addCase('pr-normal:ok', {}, true);
    for (const gate of [...alwaysRequiredGates, ...prGates]) {
      for (const status of ['failure', 'cancelled', 'skipped']) {
        addCase(`pr-normal:${gate}=${status}`, { [gate]: status }, false);
      }
    }
    for (const gate of crossBrowserGates) {
      for (const status of ['failure', 'cancelled', 'success']) {
        addCase(`pr-normal:${gate}=${status}`, { [gate]: status }, false);
      }
    }

    // 2. cross-browser labeled PR: every gate required.
    const crossBrowserOk = {
      CROSS_BROWSER: 'true',
      ...Object.fromEntries(crossBrowserGates.map((gate) => [gate, 'success'])),
    };
    addCase('pr-cross-browser:ok', crossBrowserOk, true);
    for (const gate of allGates) {
      for (const status of ['failure', 'cancelled', 'skipped']) {
        addCase(`pr-cross-browser:${gate}=${status}`, { ...crossBrowserOk, [gate]: status }, false);
      }
    }

    // 3. push: main: always-required gates pass; PR/browser gates skipped (covered by PR + wix-preview + nightly).
    const pushMainOk = {
      EVENT_NAME: 'push',
      ...Object.fromEntries([...prGates, ...crossBrowserGates].map((gate) => [gate, 'skipped'])),
    };
    addCase('push-main:ok', pushMainOk, true);
    for (const gate of alwaysRequiredGates) {
      for (const status of ['failure', 'cancelled', 'skipped']) {
        addCase(`push-main:${gate}=${status}`, { ...pushMainOk, [gate]: status }, false);
      }
    }
    for (const gate of [...prGates, ...crossBrowserGates]) {
      for (const status of ['failure', 'cancelled', 'success']) {
        addCase(`push-main:${gate}=${status}`, { ...pushMainOk, [gate]: status }, false);
      }
    }

    // 4. FAST_PATH and DOCS_ONLY (even on a cross-browser labeled PR): only always-required gates run.
    for (const mode of ['FAST_PATH', 'DOCS_ONLY'] as const) {
      const modeOk = {
        [mode]: 'true',
        CROSS_BROWSER: 'true',
        ...Object.fromEntries([...prGates, ...crossBrowserGates].map((gate) => [gate, 'skipped'])),
      };
      addCase(`${mode}:ok`, modeOk, true);
      for (const gate of alwaysRequiredGates) {
        addCase(`${mode}:${gate}=skipped`, { ...modeOk, [gate]: 'skipped' }, false);
        addCase(`${mode}:${gate}=failure`, { ...modeOk, [gate]: 'failure' }, false);
      }
      for (const gate of [...prGates, ...crossBrowserGates]) {
        addCase(`${mode}:${gate}=failure`, { ...modeOk, [gate]: 'failure' }, false);
        addCase(`${mode}:${gate}=success`, { ...modeOk, [gate]: 'success' }, false);
      }
    }

    // 5. workflow_dispatch (normal branch): always-required + PR gates pass; cross-browser skipped.
    addCase('dispatch:ok', { EVENT_NAME: 'workflow_dispatch' }, true);
    addCase('dispatch:e2e=skipped', { EVENT_NAME: 'workflow_dispatch', E2E: 'skipped' }, false);

    const outcomes = runGateBatch(cases);
    for (const id of expectPass) {
      expect(outcomes[id], `expected ${id} to pass`).toBe(0);
    }
    for (const id of expectFail) {
      expect(outcomes[id], `expected ${id} to fail closed`).not.toBe(0);
    }
  });

  it.each(['wix-bundle', 'e2e', 'web-quality'])('skips %s at the job level on push, fast_path, and docs_only', (job) => {
    const block = jobBlock(job);
    const jobIf = block.match(/^\s+if:\s*(.+)$/m)?.[1] ?? '';
    expect(jobIf).toContain("github.event_name != 'push'");
    expect(jobIf).toContain("needs.release-integrity.outputs.fast_path != 'true'");
    expect(jobIf).toContain("needs.release-integrity.outputs.docs_only != 'true'");
  });

  it.each(['e2e-cross-browser', 'lighthouse'])('gates %s behind the cross-browser PR label and fast-path guards', (job) => {
    const block = jobBlock(job);
    expect(block).toContain("github.event_name == 'pull_request'");
    expect(block).toContain("contains(github.event.pull_request.labels.*.name, 'cross-browser')");
    expect(block).toContain("needs.release-integrity.outputs.fast_path != 'true'");
    expect(block).toContain("needs.release-integrity.outputs.docs_only != 'true'");
  });

  it('classifies non-app docs/agent paths as docs_only while keeping workflow and action edits on full CI', () => {
    const classifyCase = workflow.match(/case "\$changed_path" in\n([\s\S]*?)\n\s+esac/)?.[1];
    expect(classifyCase).toBeDefined();
    const script = [
      'classify() {',
      '  docs_only=true',
      '  for changed_path in "$1"; do',
      '    case "$changed_path" in',
      classifyCase!,
      '    esac',
      '  done',
      '  echo "$1:$docs_only"',
      '}',
      ...[
        'README.md',
        'docs/PROJECT_STATE.md',
        '.claude/settings.json',
        '.agents/skills/tdd/SKILL.md',
        '.github/PULL_REQUEST_TEMPLATE.md',
        '.github/workflows/ci.yml',
        '.github/actions/install-playwright/action.yml',
        'app/page.tsx',
        'playwright.config.ts',
      ].map((path) => `classify ${shellQuote(path)}`),
    ].join('\n');

    const result = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);
    const results = Object.fromEntries(
      result.stdout
        .trim()
        .split('\n')
        .map((line) => line.split(':'))
    );
    expect(results['README.md']).toBe('true');
    expect(results['docs/PROJECT_STATE.md']).toBe('true');
    expect(results['.claude/settings.json']).toBe('true');
    expect(results['.agents/skills/tdd/SKILL.md']).toBe('true');
    expect(results['.github/PULL_REQUEST_TEMPLATE.md']).toBe('true');
    expect(results['.github/workflows/ci.yml']).toBe('false');
    expect(results['.github/actions/install-playwright/action.yml']).toBe('false');
    expect(results['app/page.tsx']).toBe('false');
    expect(results['playwright.config.ts']).toBe('false');
  });

  it('runs the report job natively on Node 26 without npm ci and keeps wix-preview unblocked on push:main', () => {
    const report = jobBlock('report');
    expect(report).toContain('node scripts/test-all.ts --report-only');
    expect(report).not.toContain('npm ci');

    const preview = jobBlock('wix-preview');
    expect(preview).toContain('needs: [release-integrity, quality, secret-scan, build]');
  });

  it('isolates Release Please PR concurrency groups by head SHA so stale pre-ledger runs never cancel HEAD', () => {
    const preflight = readFileSync('.github/workflows/pr-mergeability.yml', 'utf8');
    for (const yml of [workflow, preflight]) {
      const concurrencyBlock = yml.split('concurrency:\n')[1]?.split('\n\n')[0] ?? '';
      expect(concurrencyBlock).toContain('release-please--branches--main--components--simdream-website');
      expect(concurrencyBlock).toContain('github.event.pull_request.head.sha');
    }
  });
});
