import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Runner assignment policy for GitHub Actions on the private repository (billed per minute):
 * heavy jobs run on the 2-core arm64 runner (`actions_linux_arm`, 17% below x64), light jobs on
 * the 1-core `ubuntu-slim` runner (a third of the x64 price), and only the jobs that need x64 or
 * Docker keep `ubuntu-latest`. A new job must be classified here before it can merge.
 */
const SLIM = 'ubuntu-slim';
const ARM = 'ubuntu-24.04-arm';
const X64 = 'ubuntu-latest';
// Functional heavy PR jobs run on the Mac's self-hosted runner when the repo variable CI_HEAVY_RUNNER
// is set (scripts/ci-runner/), and fall back to hosted arm64 the moment it is cleared. Jobs that
// measure performance (the build's load smoke, Lighthouse budgets) stay hosted: on the shared machine
// the load smoke breached its p99 budgets with no code change (run 48442149825 attempt 2). Nightly
// keeps hosted arm64 because it fires at 02:00 UTC, when the Mac may be asleep.
const HEAVY = "${{ vars.CI_HEAVY_RUNNER || 'ubuntu-24.04-arm' }}";

const EXPECTED: Record<string, Record<string, string>> = {
  'ci.yml': {
    'release-integrity': SLIM,
    quality: HEAVY,
    'secret-scan': SLIM,
    build: ARM,
    'wix-bundle': HEAVY,
    e2e: HEAVY,
    // WebKit timed out on scroll-clearance predicates on arm64 (nightly run 47933930563, webkit-1: 2 failed),
    // so the Firefox/WebKit matrix stays on x64; it runs nightly and on `cross-browser` PRs only.
    'e2e-cross-browser': X64,
    'web-quality': HEAVY,
    lighthouse: ARM,
    report: SLIM,
    // Publishes to Wix with the production CLI: kept on the runner it was proven on.
    'wix-preview': X64,
  },
  'nightly.yml': {
    'check-changes': SLIM,
    build: ARM,
    'e2e-cross-browser': X64,
    lighthouse: ARM,
    // The ZAP baseline is a Docker action; ubuntu-slim has no Docker daemon.
    'zap-baseline': X64,
    'wix-blog-languages': SLIM,
  },
  // CodeQL's CLI is proven on x64 only; it now runs weekly and on demand (see the trigger test).
  'codeql.yml': { analyze: X64 },
  'pr-mergeability.yml': { preflight: SLIM },
  'release-please.yml': { 'release-please': SLIM },
  'enable-trusted-automerge.yml': { enable: SLIM },
  'google-rating-refresh.yml': { refresh: SLIM },
  'loyalty-maintenance.yml': { 'settle-and-check': SLIM },
  'security-history-audit.yml': { scan: SLIM },
  // The Wix release and rollback paths publish to production: unchanged until proven on another runner.
  'wix-release.yml': { 'verify-release': X64, publish: X64, 'verify-deployed-tag': X64 },
  'wix-rollback.yml': { rollback: X64 },
};

const WORKFLOWS = '.github/workflows';
// Only ubuntu-slim cannot run these: no Docker daemon, one core, a minimal image.
const HEAVY_MARKERS = ['./.github/actions/install-playwright', 'npm run test:', 'npm run wix:build', 'docker', 'zaproxy'];

/** `[jobId, block]` for every job of a workflow, read from the text (the repo has no YAML parser dependency). */
function jobBlocks(file: string): Array<[string, string]> {
  const text = readFileSync(join(WORKFLOWS, file), 'utf8');
  const jobs = text.split(/^jobs:\n/m)[1];
  if (!jobs) throw new Error(`${file}: no jobs section`);
  return jobs
    .split(/\n(?=  [\w-]+:\n)/)
    .map((block): [string, string] => [/^\s*([\w-]+):\n/.exec(block)?.[1] ?? '', block])
    .filter(([name]) => name !== '');
}

const runsOn = (block: string): string | undefined => /^ {4}runs-on:\s*(.+?)\s*$/m.exec(block)?.[1];

describe('GitHub Actions runner assignment', () => {
  it('classifies every workflow in the policy table', () => {
    const files = readdirSync(WORKFLOWS).filter((file) => file.endsWith('.yml')).sort();
    expect(files).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.keys(EXPECTED))('%s runs each job on its assigned runner', (file) => {
    const actual = Object.fromEntries(jobBlocks(file).map(([name, block]) => [name, runsOn(block)]));
    expect(actual).toEqual(EXPECTED[file]);
  });

  it('keeps browsers, builds and Docker off the one-core ubuntu-slim runner', () => {
    for (const file of Object.keys(EXPECTED)) {
      for (const [name, block] of jobBlocks(file)) {
        if (runsOn(block) !== SLIM) continue;
        for (const marker of HEAVY_MARKERS) {
          expect(block, `${file} job ${name} uses "${marker}" on ${SLIM}`).not.toContain(marker);
        }
      }
    }
  });

  it('keeps a hosted fallback on every self-hosted assignment', () => {
    // Clearing the one repo variable must route every heavy job back to a GitHub-hosted runner.
    for (const jobs of Object.values(EXPECTED)) {
      for (const runner of Object.values(jobs)) {
        if (!runner.includes('vars.')) continue;
        expect(runner).toBe(HEAVY);
      }
    }
    expect(HEAVY).toContain("|| 'ubuntu-24.04-arm'");
  });

  it('runs CodeQL weekly and on demand, not on every push to main', () => {
    const codeql = readFileSync(join(WORKFLOWS, 'codeql.yml'), 'utf8');
    const triggers = codeql.split(/^on:\n/m)[1]?.split(/^\w/m)[0] ?? '';
    expect(triggers).toContain('schedule:');
    expect(triggers).toContain('workflow_dispatch:');
    expect(triggers).not.toMatch(/^\s{2}push:/m);
  });

  it('installs Playwright per architecture: separate browser cache and no x64 APT mirror on arm64', () => {
    const action = readFileSync('.github/actions/install-playwright/action.yml', 'utf8');
    expect(action).toMatch(/key: \$\{\{ runner\.os \}\}-\$\{\{ runner\.arch \}\}-playwright-/);
    // arm64 Ubuntu serves packages from ports.ubuntu.com; rewriting its sources to archive.ubuntu.com breaks apt.
    expect(action).toContain('dpkg --print-architecture');
    expect(action).toContain("= 'amd64'");
  });
});
