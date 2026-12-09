import { describe, expect, it } from 'vitest';
import {
  artifactFamily,
  cacheFamily,
  parseDuration,
  selectArtifacts,
  selectCaches,
  summarize,
  type ArtifactRecord,
  type CacheRecord,
} from '../../scripts/gh-storage-rules';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW - hours * 36e5).toISOString();

const artifact = (id: number, name: string, ageHours: number, extra: Partial<ArtifactRecord> = {}): ArtifactRecord => ({
  id,
  name,
  size_in_bytes: 1_000_000,
  created_at: hoursAgo(ageHours),
  expired: false,
  workflow_run: { id: 1000 + id },
  ...extra,
});

describe('parseDuration', () => {
  it('reads minutes, hours, days and weeks', () => {
    expect(parseDuration('30m')).toBe(30 * 60_000);
    expect(parseDuration('48h')).toBe(48 * 36e5);
    expect(parseDuration('1d')).toBe(864e5);
    expect(parseDuration('2w')).toBe(14 * 864e5);
  });

  it('rejects anything else', () => {
    for (const bad of ['', '1', 'd', '1.5d', '-1d', '1y']) expect(() => parseDuration(bad), bad).toThrow();
  });
});

describe('selectArtifacts', () => {
  const rules = { now: NOW, olderThan: '1d', debugOlderThan: '48h', activeRuns: new Set([1007]) };
  const artifacts: ArtifactRecord[] = [
    artifact(1, 'results-vitest', 30), // older than a day: remove
    artifact(2, 'results-vitest', 2), // younger than a day: a "Re-run failed jobs" may still read it
    artifact(3, 'debug-web-quality-shard-2', 30), // failure bundle younger than 48 h: keep
    artifact(4, 'debug-web-quality-shard-2', 50), // failure bundle older than 48 h: remove
    artifact(5, 'wix-production-v1.58.1', 400), // publish record: never
    artifact(6, 'zap-baseline-report', 400), // third-party report: never
    artifact(7, 'next-build', 40), // its run is still in progress: keep
    artifact(8, 'gitleaks-results.sarif', 400), // third-party report: never
    artifact(9, 'nightly-debug-e2e-webkit-1', 100), // nightly failure bundle older than 48 h: remove
    artifact(10, 'results-load', 300, { expired: true }), // already expired: nothing to delete
    artifact(11, 'next-build', 30, { workflow_run: null }), // run record gone: judged by age alone
    artifact(12, 'results-vitest', 30, { created_at: 'n/a' }), // unreadable date: never fail open
  ];

  it('removes only artifacts uploaded before their window, and says why', () => {
    const { remove } = selectArtifacts(artifacts, rules);
    const reasons = Object.fromEntries(remove.map(({ item, reason }) => [item.id, reason]));
    expect(Object.keys(reasons).map(Number).sort((a, b) => a - b)).toEqual([1, 4, 9, 11]);
    expect(reasons[1]).toBe('older than 1d');
    expect(reasons[4]).toBe('failure bundle older than 48h');
    expect(reasons[9]).toBe('failure bundle older than 48h');
    expect(reasons[11]).toBe('older than 1d');
  });

  it('explains every kept artifact', () => {
    const { keep } = selectArtifacts(artifacts, rules);
    const reasons = Object.fromEntries(keep.map(({ item, reason }) => [item.id, reason]));
    expect(reasons[2]).toMatch(/younger than 1d/);
    expect(reasons[3]).toMatch(/failure bundle younger than 48h/);
    expect(reasons[5]).toMatch(/protected/);
    expect(reasons[6]).toMatch(/protected/);
    expect(reasons[7]).toMatch(/in progress/);
    expect(reasons[8]).toMatch(/protected/);
    expect(reasons[10]).toMatch(/expired/);
    expect(reasons[12]).toBe('unreadable created_at');
  });

  it('never shortens the failure-bundle window below the general one', () => {
    const { keep } = selectArtifacts([artifact(1, 'debug-lighthouse', 20)], { ...rules, debugOlderThan: '12h' });
    expect(keep.map(({ reason }) => reason)).toEqual(['younger than 1d']);
  });
});

describe('cacheFamily', () => {
  it('drops the content hash and the Playwright version, keeps the CodeQL language', () => {
    expect(cacheFamily('node-cache-Linux-arm64-npm-505150072d2e3427b9333c4bae2703535b0c0d1e2f3a4b5c6d7e8f9a0b1c2d3e')).toBe('node-cache-Linux-arm64-npm');
    expect(cacheFamily('Linux-ARM64-playwright-1.65.2-chromium')).toBe('Linux-ARM64-playwright-chromium');
    expect(cacheFamily('Linux-X64-playwright-1.65.2-mobile-safari')).toBe('Linux-X64-playwright-mobile-safari');
    // One trap cache per analysed commit; a second language must stay its own family.
    expect(cacheFamily('codeql-trap-1-2.27.5-javascript-cf7787da12ba6f13d1bd802702f61f43d7bbda03')).toBe('codeql-trap-1-2.27.5-javascript');
    expect(cacheFamily('gitleaks-cache-8.24.3-linux-x64')).toBe('gitleaks-cache-8.24.3-linux-x64');
  });
});

describe('artifactFamily', () => {
  it('folds shards and browsers into their family', () => {
    expect(artifactFamily('results-e2e-chromium')).toBe('results-e2e-<browser>');
    expect(artifactFamily('nightly-results-e2e-webkit-2')).toBe('nightly-results-e2e-<browser>');
    expect(artifactFamily('debug-web-quality-shard-1')).toBe('debug-web-quality-shard');
    expect(artifactFamily('results-vitest')).toBe('results-vitest');
    expect(artifactFamily('wix-production-v1.58.1')).toBe('wix-production');
    expect(artifactFamily('wix-preview-c0c313af7208c0ef2c66cd3714e0378fd887608d')).toBe('wix-preview');
  });
});

describe('selectCaches', () => {
  const cache = (id: number, key: string, ref: string, accessedHoursAgo: number): CacheRecord => ({
    id,
    key,
    ref,
    size_in_bytes: 200_000_000,
    last_accessed_at: hoursAgo(accessedHoursAgo),
  });
  const caches: CacheRecord[] = [
    cache(1, 'node-cache-Linux-arm64-npm-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'refs/pull/510/merge', 30), // closed PR
    cache(2, 'node-cache-Linux-arm64-npm-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'refs/pull/533/merge', 1), // open PR
    cache(3, 'node-cache-Linux-arm64-npm-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'refs/heads/main', 1), // newest npm on main
    cache(4, 'node-cache-Linux-arm64-npm-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'refs/heads/main', 20), // superseded lockfile
    cache(5, 'Linux-ARM64-playwright-1.65.2-chromium', 'refs/heads/main', 3), // newest browser cache
    cache(6, 'Linux-playwright-1.65.2-chromium', 'refs/heads/main', 90), // legacy key without architecture
    cache(7, 'node-cache-Linux-x64-npm-cccccccccccccccccccccccccccccccc', 'refs/heads/devel/ci-runner-cost', 40), // deleted branch
    cache(8, 'node-cache-Linux-x64-npm-cccccccccccccccccccccccccccccccc', 'refs/heads/devel/live-work', 40), // live branch
    cache(9, 'node-cache-Linux-x64-npm-cccccccccccccccccccccccccccccccc', 'refs/tags/v1.0.0', 40), // unknown ref kind
  ];
  const rules = { openPulls: new Set([533]), branches: new Set(['main', 'devel/live-work']), defaultBranch: 'main' };

  it('removes closed-PR, deleted-branch, superseded and legacy caches only', () => {
    const { remove, keep } = selectCaches(caches, rules);
    const removed = Object.fromEntries(remove.map(({ item, reason }) => [item.id, reason]));
    expect(Object.keys(removed).map(Number).sort((a, b) => a - b)).toEqual([1, 4, 6, 7]);
    expect(removed[1]).toBe('closed pull request #510');
    expect(removed[4]).toBe('superseded node-cache-Linux-arm64-npm on main');
    expect(removed[6]).toBe('legacy key without architecture');
    expect(removed[7]).toBe('deleted branch devel/ci-runner-cost');
    const kept = Object.fromEntries(keep.map(({ item, reason }) => [item.id, reason]));
    expect(kept[2]).toBe('open pull request #533');
    expect(kept[3]).toBe('newest node-cache-Linux-arm64-npm on main');
    expect(kept[5]).toBe('newest Linux-ARM64-playwright-chromium on main');
    expect(kept[8]).toBe('live branch devel/live-work');
    expect(kept[9]).toBe('unknown ref refs/tags/v1.0.0');
  });
});

describe('summarize', () => {
  it('counts items and converts bytes to GB with two decimals', () => {
    const decisions = [
      { item: { size_in_bytes: 2 ** 30 }, reason: 'a' },
      { item: { size_in_bytes: 2 ** 29 }, reason: 'b' },
    ];
    expect(summarize(decisions)).toEqual({ count: 2, bytes: 3 * 2 ** 29, gb: 1.5 });
    expect(summarize([])).toEqual({ count: 0, bytes: 0, gb: 0 });
  });
});
