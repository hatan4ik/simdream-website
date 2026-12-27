import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { upsertWixPublicationEvidence, type WixPublicationEvidence } from './release-ledger';

const TAG_PATTERN = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const SHA_PATTERN = /^[a-f0-9]{40}$/;
const REPOSITORY_PATTERN = /^[\w.-]+\/[\w.-]+$/;

function requireOption(value: string | undefined, name: string): string {
  if (!value || value.startsWith('--')) throw new Error(`Missing --${name}.`);
  return value;
}

export function assertHttpsWixUrl(value: string): string {
  const url = new URL(value);
  const allowedHost =
    (url.hostname.endsWith('.wix-site-host.com') && !url.hostname.startsWith('.')) ||
    url.hostname === 'simdream.co.il' ||
    url.hostname === 'www.simdream.co.il';
  if (
    url.protocol !== 'https:' ||
    !allowedHost ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Wix site URL must be an HTTPS wix-site-host.com or simdream.co.il origin.');
  }
  return url.toString().replace(/\/$/, '');
}

function assertIsoTimestamp(value: string): string {
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.valueOf())) throw new Error('Published time must be ISO-8601.');
  return timestamp.toISOString();
}

const releasesBaseUrl = (repository: string) => `https://api.github.com/repos/${repository}/releases`;

export function releaseApiUrl(repository: string, tag: string): string {
  return `${releasesBaseUrl(repository)}/tags/${encodeURIComponent(tag)}`;
}

export function releaseUpdateApiUrl(repository: string, releaseId: number): string {
  if (!Number.isSafeInteger(releaseId) || releaseId < 1) throw new Error('GitHub Release id is invalid.');
  return `${releasesBaseUrl(repository)}/${releaseId}`;
}

export function updateReleaseRequest(body: string, evidence: WixPublicationEvidence): { body: string } {
  return { body: upsertWixPublicationEvidence(body, evidence) };
}

interface GitHubRelease {
  id: number;
  body: string | null;
}

async function githubJson<T>(url: string, token: string, errorPrefix: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('X-GitHub-Api-Version', '2022-11-28');

  const response = await fetch(url, { ...init, headers });
  if (!response.ok) throw new Error(`${errorPrefix}: HTTP ${response.status}.`);
  return (await response.json()) as T;
}

export async function recordWixRelease(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      tag: { type: 'string' },
      commit: { type: 'string' },
      'published-at': { type: 'string' },
      'site-url': { type: 'string' },
      output: { type: 'string' },
    },
    strict: true,
  });
  const tag = requireOption(values.tag, 'tag');
  const commit = requireOption(values.commit, 'commit');
  const publishedAt = assertIsoTimestamp(requireOption(values['published-at'], 'published-at'));
  const siteUrl = assertHttpsWixUrl(requireOption(values['site-url'], 'site-url'));
  const output = requireOption(values.output, 'output');
  const repository = process.env.GITHUB_REPOSITORY;
  const token = process.env.GH_TOKEN;
  const runId = process.env.GITHUB_RUN_ID;
  const serverUrl = process.env.GITHUB_SERVER_URL ?? 'https://github.com';

  if (!TAG_PATTERN.test(tag)) throw new Error('Release tag must be SemVer and start with v.');
  if (!SHA_PATTERN.test(commit)) throw new Error('Release commit must be a 40-character lowercase SHA.');
  if (!repository || !REPOSITORY_PATTERN.test(repository)) throw new Error('GITHUB_REPOSITORY is invalid.');
  if (!token) throw new Error('GH_TOKEN is required to update the GitHub Release.');
  if (!runId || !/^\d+$/.test(runId)) throw new Error('GITHUB_RUN_ID is invalid.');

  const evidence: WixPublicationEvidence = {
    tag,
    commit,
    publishedAt,
    siteUrl,
    workflowRunUrl: `${serverUrl}/${repository}/actions/runs/${runId}`,
  };
  const url = releaseApiUrl(repository, tag);
  const release = await githubJson<GitHubRelease>(url, token, `Unable to read GitHub Release for ${tag}`);
  await githubJson(releaseUpdateApiUrl(repository, release.id), token, `Unable to update GitHub Release for ${tag}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updateReleaseRequest(release.body ?? '', evidence)),
  });

  await writeFile(output, `${upsertWixPublicationEvidence('', evidence)}\n`);
}

if (process.argv[1]?.endsWith('record-wix-release.ts')) {
  recordWixRelease(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
