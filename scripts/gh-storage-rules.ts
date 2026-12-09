/**
 * Pure selection rules for the GitHub Actions storage cleanup (`scripts/gh-storage.ts`), kept free of
 * I/O so `tests/unit/gh-storage-rules.test.ts` can pin them.
 *
 * Artifacts: a run that has finished is not done with its artifacts. "Re-run failed jobs" re-executes
 * only the failed jobs, and the browser jobs then download the earlier attempt's `next-build`, so an
 * artifact is deleted only once it is older than the window (default one day, the retention of
 * `results-*` and `next-build`). Failure bundles get a longer window; publish records and third-party
 * reports are never deleted.
 *
 * Caches: GitHub restores a cache only from the run's own ref or the default branch, so caches on a
 * closed pull request's merge ref or on a deleted branch are dead, and on the default branch only the
 * most recently accessed entry per key family can still be restored.
 */
export interface ArtifactRecord {
  id: number;
  name: string;
  size_in_bytes: number;
  created_at: string;
  expires_at?: string;
  expired?: boolean;
  workflow_run?: { id?: number } | null;
}

export interface CacheRecord {
  id: number;
  key: string;
  ref: string;
  size_in_bytes: number;
  last_accessed_at: string;
}

export interface Decision<T> {
  item: T;
  reason: string;
}

export interface Selection<T> {
  remove: Decision<T>[];
  keep: Decision<T>[];
}

export interface ArtifactRules {
  now: number;
  /** Duration text such as `1d`: artifacts younger than this are kept whatever their name. */
  olderThan: string;
  /** Duration text such as `48h`: `debug-*` failure bundles younger than this are kept (never shorter than `olderThan`). */
  debugOlderThan: string;
  /** Ids of workflow runs that are queued or in progress. */
  activeRuns: ReadonlySet<number>;
}

export interface CacheRules {
  openPulls: ReadonlySet<number>;
  branches: ReadonlySet<string>;
  defaultBranch: string;
}

/** Publish records and third-party reports (ZAP, gitleaks): a few KB each and the only trace of a publish. */
const PROTECTED_ARTIFACTS: readonly RegExp[] = [/^wix-/, /^zap/, /^gitleaks/];
const DEBUG_ARTIFACT = /^(nightly-)?debug-/;

const DURATION_UNITS: Readonly<Record<string, number>> = { m: 60_000, h: 36e5, d: 864e5, w: 7 * 864e5 };

export function parseDuration(text: string): number {
  const match = /^(\d+)([mhdw])$/.exec(text);
  const unit = match ? DURATION_UNITS[match[2]] : undefined;
  if (!match || unit === undefined) {
    throw new Error(`Invalid duration "${text}": use a whole number with m, h, d or w, for example 48h or 1d.`);
  }
  return Number(match[1]) * unit;
}

export function selectArtifacts(artifacts: readonly ArtifactRecord[], rules: ArtifactRules): Selection<ArtifactRecord> {
  const olderThanMs = parseDuration(rules.olderThan);
  const debugOlderThanMs = parseDuration(rules.debugOlderThan);
  const selection: Selection<ArtifactRecord> = { remove: [], keep: [] };
  for (const item of artifacts) {
    const age = rules.now - Date.parse(item.created_at);
    const isDebug = DEBUG_ARTIFACT.test(item.name);
    const runId = item.workflow_run?.id;
    let keepReason: string | undefined;
    if (item.expired) keepReason = 'already expired';
    // A date GitHub did not send, or sent reshaped, must never read as "old enough".
    else if (!Number.isFinite(age)) keepReason = 'unreadable created_at';
    else if (PROTECTED_ARTIFACTS.some((pattern) => pattern.test(item.name))) keepReason = 'protected name';
    else if (runId !== undefined && rules.activeRuns.has(runId)) keepReason = 'run in progress';
    else if (age < olderThanMs) keepReason = `younger than ${rules.olderThan}`;
    else if (isDebug && age < debugOlderThanMs) keepReason = `failure bundle younger than ${rules.debugOlderThan}`;
    if (keepReason !== undefined) selection.keep.push({ item, reason: keepReason });
    else selection.remove.push({ item, reason: isDebug ? `failure bundle older than ${rules.debugOlderThan}` : `older than ${rules.olderThan}` });
  }
  return selection;
}

/**
 * The cache key without its content hash or Playwright version: entries of one family replace each other.
 * A CodeQL trap key (`codeql-trap-1-<cli>-<language>-<commit>`) keeps its language; the hash rule strips the commit.
 */
export function cacheFamily(key: string): string {
  const playwright = /^(.+?-playwright)-\d+(?:\.\d+)*-(.+)$/.exec(key);
  if (playwright) return `${playwright[1]}-${playwright[2]}`;
  return key.replace(/-[0-9a-f]{20,}$/, '');
}

// The Playwright cache key before PR #510 had no architecture segment (`Linux-playwright-<version>-<browser>`).
const LEGACY_PLAYWRIGHT_KEY = /^[A-Za-z]+-playwright-/;

export function selectCaches(caches: readonly CacheRecord[], rules: CacheRules): Selection<CacheRecord> {
  const selection: Selection<CacheRecord> = { remove: [], keep: [] };
  const onDefaultBranch = new Map<string, CacheRecord[]>();
  for (const item of caches) {
    const pull = /^refs\/pull\/(\d+)\/merge$/.exec(item.ref);
    const branch = /^refs\/heads\/(.+)$/.exec(item.ref)?.[1];
    if (pull) {
      const open = rules.openPulls.has(Number(pull[1]));
      (open ? selection.keep : selection.remove).push({ item, reason: `${open ? 'open' : 'closed'} pull request #${pull[1]}` });
    } else if (branch === rules.defaultBranch) {
      if (LEGACY_PLAYWRIGHT_KEY.test(item.key)) selection.remove.push({ item, reason: 'legacy key without architecture' });
      else onDefaultBranch.set(cacheFamily(item.key), [...(onDefaultBranch.get(cacheFamily(item.key)) ?? []), item]);
    } else if (branch !== undefined) {
      const live = rules.branches.has(branch);
      (live ? selection.keep : selection.remove).push({ item, reason: `${live ? 'live' : 'deleted'} branch ${branch}` });
    } else {
      selection.keep.push({ item, reason: `unknown ref ${item.ref}` });
    }
  }
  for (const [family, items] of onDefaultBranch) {
    const newestFirst = [...items].sort((a, b) => Date.parse(b.last_accessed_at) - Date.parse(a.last_accessed_at));
    for (const [index, item] of newestFirst.entries()) {
      if (index === 0) selection.keep.push({ item, reason: `newest ${family} on ${rules.defaultBranch}` });
      else selection.remove.push({ item, reason: `superseded ${family} on ${rules.defaultBranch}` });
    }
  }
  return selection;
}

export function summarize<T extends { size_in_bytes: number }>(decisions: readonly Decision<T>[]): { count: number; bytes: number; gb: number } {
  const bytes = decisions.reduce((sum, { item }) => sum + item.size_in_bytes, 0);
  return { count: decisions.length, bytes, gb: Math.round((bytes / 2 ** 30) * 100) / 100 };
}

/** Shard numbers, release tags, commit SHAs and browser names fold into one family per upload step for the inventory. */
export function artifactFamily(name: string): string {
  return name.replace(/-(v\d+(?:\.\d+)*|[0-9a-f]{40}|\d+)$/, '').replace(/-(chromium|firefox|webkit|mobile-safari|mobile-chrome).*$/, '-<browser>');
}
