/**
 * GitHub Actions storage of the private repository: inventory and cleanup of artifacts and caches.
 *
 *   npm run gh:storage -- inventory [--repo owner/name | --all-repos]
 *   npm run gh:storage -- clean artifacts [--repo owner/name] [--older-than 1d] [--debug-older-than 48h] [--apply]
 *   npm run gh:storage -- clean caches [--repo owner/name] [--apply]
 *
 * Every command is a dry run until `--apply`. Each deletion, and each failed deletion, is appended to
 * a JSONL ledger (`--ledger`, default `test-results/gh-storage-<artifacts|caches>-<time>.jsonl`). The
 * token comes from `GH_TOKEN` or `GITHUB_TOKEN`, else from `gh auth token`; the repository from
 * `--repo`, `GITHUB_REPOSITORY` or the checkout's `gh repo view`. The selection rules live in
 * `scripts/gh-storage-rules.ts`. Billing figures are not read here: they need the `user` token scope.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import {
  artifactFamily,
  selectArtifacts,
  selectCaches,
  summarize,
  type ArtifactRecord,
  type CacheRecord,
  type Decision,
} from './gh-storage-rules';

const API = 'https://api.github.com';
const PAGE = 100;
const MAX_PAGES = 100;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const gh = (args: string[]) => execFileSync('gh', args, { encoding: 'utf8' }).trim();

class GitHub {
  constructor(private readonly token: string) {}

  async call(method: 'GET' | 'DELETE', path: string): Promise<{ status: number; body: unknown }> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const response = await fetch(`${API}/${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      });
      const text = await response.text();
      const remaining = response.headers.get('x-ratelimit-remaining');
      const retryAfter = response.headers.get('retry-after');
      // Primary limit: remaining 0 until the reset; secondary limit: retry-after or a message, wait a minute.
      const limited = response.status === 429 || (response.status === 403 && (remaining === '0' || retryAfter !== null || /rate limit/i.test(text)));
      if (limited) {
        const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
        const wait = remaining === '0' ? Math.max(5_000, reset - Date.now() + 2_000) : Math.max(Number(retryAfter ?? 0) * 1000, 60_000);
        console.error(`GitHub rate limit (${response.status}); waiting ${Math.round(wait / 1000)} s`);
        await sleep(wait);
        continue;
      }
      if (response.status >= 500) {
        await sleep(2_000 * (attempt + 1));
        continue;
      }
      return { status: response.status, body: text ? JSON.parse(text) : null };
    }
    throw new Error(`GitHub API gave up after 6 attempts: ${method} ${path}`);
  }

  /** Every page of a list endpoint; throws on any status but 200, so a missing permission never reads as "nothing there". */
  async list<T>(path: string, pick: (body: unknown) => T[]): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { status, body } = await this.call('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=${PAGE}&page=${page}`);
      if (status !== 200) throw new Error(`GitHub ${status} for ${path}: ${JSON.stringify(body).slice(0, 300)}`);
      const chunk = pick(body);
      items.push(...chunk);
      if (chunk.length < PAGE) return items;
    }
    console.error(`${path}: listing stopped at ${MAX_PAGES * PAGE} items; run again to reach the rest`);
    return items;
  }

  /** DELETE; a 404 means the item is already gone and counts as done. */
  async remove(path: string): Promise<number> {
    const { status, body } = await this.call('DELETE', path);
    if (status !== 204 && status !== 404) throw new Error(`GitHub ${status} deleting ${path}: ${JSON.stringify(body).slice(0, 300)}`);
    return status;
  }
}

async function repoFacts(api: GitHub, repo: string) {
  const { status, body } = await api.call('GET', `repos/${repo}`);
  if (status !== 200) throw new Error(`Repository ${repo} is not visible to this token (HTTP ${status}).`);
  const pulls = await api.list(`repos/${repo}/pulls?state=open`, (page) => page as Array<{ number: number }>);
  const branches = await api.list(`repos/${repo}/branches`, (page) => page as Array<{ name: string }>);
  return {
    defaultBranch: (body as { default_branch: string }).default_branch,
    openPulls: new Set(pulls.map((pull) => pull.number)),
    branches: new Set(branches.map((branch) => branch.name)),
  };
}

// Expired artifacts stay in the listing until GitHub purges them; filtering after the call keeps the page count honest.
const liveArtifacts = async (api: GitHub, repo: string) =>
  (await api.list(`repos/${repo}/actions/artifacts`, (page) => (page as { artifacts: ArtifactRecord[] }).artifacts)).filter((artifact) => !artifact.expired);
const caches = (api: GitHub, repo: string) => api.list(`repos/${repo}/actions/caches`, (page) => (page as { actions_caches: CacheRecord[] }).actions_caches);

async function activeRunIds(api: GitHub, repo: string): Promise<Set<number>> {
  const ids = new Set<number>();
  for (const status of ['queued', 'in_progress', 'waiting', 'requested', 'pending']) {
    const runs = await api.list(`repos/${repo}/actions/runs?status=${status}`, (page) => (page as { workflow_runs: Array<{ id: number }> }).workflow_runs);
    for (const run of runs) ids.add(run.id);
  }
  return ids;
}

/** Sizes per group, largest first; `label` picks the group of a decision (its reason, or the artifact family). */
function grouped<T extends { size_in_bytes: number }>(decisions: Decision<T>[], label: (decision: Decision<T>) => string) {
  const groups = new Map<string, Decision<T>[]>();
  for (const decision of decisions) groups.set(label(decision), [...(groups.get(label(decision)) ?? []), decision]);
  return Object.fromEntries([...groups].sort((a, b) => summarize(b[1]).bytes - summarize(a[1]).bytes).map(([key, list]) => [key, summarize(list)]));
}
const byReason = <T extends { size_in_bytes: number }>(decisions: Decision<T>[]) => grouped(decisions, (decision) => decision.reason);
const byFamily = (decisions: Decision<ArtifactRecord>[]) => grouped(decisions, (decision) => artifactFamily(decision.item.name));
const asDecisions = <T>(items: T[]): Decision<T>[] => items.map((item) => ({ item, reason: '' }));

async function inventory(api: GitHub, repo: string, now: number) {
  try {
    const artifacts = await liveArtifacts(api, repo);
    // Created under an older, longer retention setting: a repository retention change does not touch them.
    const longExpiry = artifacts.filter((artifact) => Date.parse(artifact.expires_at ?? '') > now + 10 * 864e5);
    const cached = await caches(api, repo);
    const dead = selectCaches(cached, await repoFacts(api, repo)).remove;
    return {
      repo,
      artifacts: {
        ...summarize(asDecisions(artifacts)),
        byFamily: byFamily(asDecisions(artifacts)),
        longExpiry: summarize(asDecisions(longExpiry)),
        oldest: artifacts.map((artifact) => artifact.created_at).sort()[0] ?? null,
      },
      caches: { ...summarize(asDecisions(cached)), dead: summarize(dead), deadByReason: byReason(dead) },
    };
  } catch (error) {
    return { repo, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Deletes every decision, recording each outcome in the ledger; a failure is logged and the others continue. */
async function applyDeletions<T extends { id: number; size_in_bytes: number }>(
  api: GitHub,
  decisions: Decision<T>[],
  path: (item: T) => string,
  ledger: string,
  concurrency: number,
) {
  mkdirSync(dirname(ledger), { recursive: true });
  let next = 0;
  let deleted = 0;
  let failed = 0;
  let bytes = 0;
  const worker = async () => {
    while (next < decisions.length) {
      const decision = decisions[next++];
      if (!decision) break;
      const { item, reason } = decision;
      try {
        const status = await api.remove(path(item));
        deleted++;
        bytes += item.size_in_bytes;
        appendFileSync(ledger, `${JSON.stringify({ ...item, reason, status, deletedAt: new Date().toISOString() })}\n`);
      } catch (error) {
        failed++;
        appendFileSync(ledger, `${JSON.stringify({ ...item, reason, error: error instanceof Error ? error.message : String(error) })}\n`);
      }
      if ((deleted + failed) % 200 === 0) console.error(`${deleted + failed}/${decisions.length} done, ${failed} failed`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, decisions.length) }, worker));
  return { deleted, failed, gb: Math.round((bytes / 2 ** 30) * 100) / 100, ledger };
}

const USAGE = `Usage:
  npm run gh:storage -- inventory [--repo owner/name | --all-repos]
  npm run gh:storage -- clean artifacts [--repo owner/name] [--older-than 1d] [--debug-older-than 48h] [--apply] [--ledger path]
  npm run gh:storage -- clean caches [--repo owner/name] [--apply] [--ledger path]`;

export async function runGhStorage(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      repo: { type: 'string' },
      'all-repos': { type: 'boolean', default: false },
      'older-than': { type: 'string', default: '1d' },
      'debug-older-than': { type: 'string', default: '48h' },
      apply: { type: 'boolean', default: false },
      ledger: { type: 'string' },
    },
  });
  const [command, target] = positionals;
  if (!(command === 'inventory' || (command === 'clean' && (target === 'artifacts' || target === 'caches')))) {
    console.error(USAGE);
    return 2;
  }
  const api = new GitHub(process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN ?? gh(['auth', 'token']));
  const repo = values.repo ?? process.env.GITHUB_REPOSITORY ?? gh(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner']);
  const now = Date.now();
  const print = (value: unknown) => console.log(JSON.stringify(value, null, 1));
  const mode = values.apply ? 'apply' : 'dry run';

  if (command === 'inventory') {
    // Public repositories are not billed for storage, so only private ones are listed (up to 200 of them).
    const repos = values['all-repos']
      ? (JSON.parse(gh(['repo', 'list', repo.split('/')[0] ?? '', '--visibility', 'private', '--limit', '200', '--json', 'nameWithOwner'])) as Array<{ nameWithOwner: string }>).map((entry) => entry.nameWithOwner)
      : [repo];
    for (const name of repos) print(await inventory(api, name, now));
    return 0;
  }

  const ledger = values.ledger ?? `test-results/gh-storage-${target}-${new Date(now).toISOString().replace(/[:.]/g, '-')}.jsonl`;
  if (target === 'artifacts') {
    const rules = { now, olderThan: values['older-than'], debugOlderThan: values['debug-older-than'], activeRuns: await activeRunIds(api, repo) };
    const { remove, keep } = selectArtifacts(await liveArtifacts(api, repo), rules);
    print({ repo, mode, rules: { ...rules, activeRuns: [...rules.activeRuns] }, remove: { ...summarize(remove), byFamily: byFamily(remove) }, keep: { ...summarize(keep), byReason: byReason(keep) } });
    if (!values.apply) return 0;
    const outcome = await applyDeletions(api, remove, (item) => `repos/${repo}/actions/artifacts/${item.id}`, ledger, 4);
    print(outcome);
    return outcome.failed === 0 ? 0 : 1;
  }

  const { remove, keep } = selectCaches(await caches(api, repo), await repoFacts(api, repo));
  print({ repo, mode, remove: { ...summarize(remove), byReason: byReason(remove) }, keep: { ...summarize(keep), byReason: byReason(keep) } });
  if (!values.apply) return 0;
  // A few dozen caches at most: one at a time is fast enough and keeps the ledger in listing order.
  const outcome = await applyDeletions(api, remove, (item) => `repos/${repo}/actions/caches/${item.id}`, ledger, 1);
  print(outcome);
  return outcome.failed === 0 ? 0 : 1;
}

if (process.argv[1]?.endsWith('gh-storage.ts')) {
  runGhStorage(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    },
  );
}
