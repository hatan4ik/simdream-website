import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from './_support/source';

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
