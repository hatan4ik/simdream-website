import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Artifact retention policy for GitHub Actions on the private repository (storage billed per GB-day,
 * 2 GB included for the whole account). On 9 Dec 2026 the repository held 9.4 GB of artifacts: JUnit
 * summaries that only the `report` job of the same run reads, and 200-300 MB Playwright failure bundles.
 * Every upload names its family here, and every family has a retention cap in days.
 */
const RETENTION_CAP: Array<[RegExp, number]> = [
  // JUnit XML and coverage summaries: read by the report job of the same run, never later.
  [/^(nightly-)?results-/, 1],
  // The production build handed to the browser jobs of the same run.
  [/^(nightly-)?next-build$/, 1],
  // Failure diagnostics (Playwright traces, reports, screenshots): the heaviest family, 100-300 MB each.
  [/^(nightly-)?debug-/, 3],
];
// Small records that may keep the repository default: a publish or preview log and the nightly ZAP report.
const UNCAPPED = [/^wix-(production|staging-verification|rollback|preview)-/, /^zap-baseline-report$/];

const WORKFLOWS = '.github/workflows';
const ACTIONS = '.github/actions';

/** Every step of a workflow or composite action that uploads an artifact, as its text block. */
function uploadSteps(text: string): string[] {
  const steps: string[] = [];
  let current: string[] | null = null;
  let dashIndent = -1;
  for (const line of text.split('\n')) {
    const dash = /^(\s*)- /.exec(line);
    const indent = line.search(/\S/);
    if (dash && (dashIndent < 0 || dash[1].length <= dashIndent)) {
      if (current) steps.push(current.join('\n'));
      current = [line];
      dashIndent = dash[1].length;
      continue;
    }
    if (current && !dash && indent >= 0 && indent <= dashIndent) {
      steps.push(current.join('\n'));
      current = null;
      dashIndent = -1;
      continue;
    }
    if (current) current.push(line);
  }
  if (current) steps.push(current.join('\n'));
  return steps.filter((step) => step.includes('uses: actions/upload-artifact'));
}

/** The `path:` entries of an upload step: one inline value, or the lines of a `path: |` block. */
function pathsOf(withBlock: string): string[] {
  const inline = /^\s*path:\s*(\S.*)$/m.exec(withBlock)?.[1]?.trim();
  if (inline && inline !== '|') return [inline];
  const block = withBlock.split(/^\s*path:\s*\|\s*$/m)[1] ?? '';
  const paths: string[] = [];
  for (const line of block.split('\n').slice(1)) {
    if (!/^\s{12}\S/.test(line)) break;
    paths.push(line.trim());
  }
  return paths;
}

function artifactOf(step: string): { name: string; retentionDays: number | undefined; paths: string[] } {
  const withBlock = step.split(/^\s*with:\s*$/m)[1] ?? '';
  const raw = /^\s*name:\s*(.+?)\s*$/m.exec(withBlock)?.[1] ?? '';
  // `results-e2e-${{ matrix.name }}` classifies by its literal prefix.
  const name = raw.replace(/\$\{\{[^}]*\}\}/g, '');
  const retention = /^\s*retention-days:\s*(\d+)\s*$/m.exec(withBlock)?.[1];
  return { name, retentionDays: retention === undefined ? undefined : Number(retention), paths: pathsOf(withBlock) };
}

const files = [
  ...readdirSync(WORKFLOWS).filter((file) => file.endsWith('.yml')).map((file) => join(WORKFLOWS, file)),
  ...readdirSync(ACTIONS).map((dir) => join(ACTIONS, dir, 'action.yml')),
];
const uploads = files.flatMap((file) => uploadSteps(readFileSync(file, 'utf8')).map((step) => ({ file, ...artifactOf(step) })));

describe('GitHub Actions artifact retention', () => {
  it('finds the upload steps of the CI, nightly and release workflows', () => {
    expect(uploads.length).toBeGreaterThanOrEqual(12);
    expect(uploads.map((upload) => upload.name)).toContain('results-vitest');
  });

  it('classifies every uploaded artifact as capped or deliberately uncapped', () => {
    for (const upload of uploads) {
      const classified = [...RETENTION_CAP.map(([pattern]) => pattern), ...UNCAPPED].some((pattern) => pattern.test(upload.name));
      expect(classified, `${upload.file}: artifact "${upload.name}" is not classified in tests/unit/ci-artifacts.test.ts`).toBe(true);
    }
  });

  it('uploads Playwright failure diagnostics once, as the raw test-results tree', () => {
    // The HTML report copies every attachment (trace, video, screenshots, visual diffs) into its data/ folder,
    // so uploading both trees doubled each bundle; the raw tree keeps the file names the baseline recipes use.
    for (const upload of uploads) {
      if (!/^(nightly-)?debug-/.test(upload.name)) continue;
      for (const path of upload.paths) {
        expect(path, `${upload.file}: artifact "${upload.name}" uploads the HTML report tree ${path}`).not.toMatch(/^playwright-report-/);
      }
    }
  });

  it('keeps every capped artifact family within its retention cap', () => {
    for (const upload of uploads) {
      const cap = RETENTION_CAP.find(([pattern]) => pattern.test(upload.name))?.[1];
      if (cap === undefined) continue;
      expect(upload.retentionDays, `${upload.file}: artifact "${upload.name}" declares no retention-days`).toBeDefined();
      expect(upload.retentionDays, `${upload.file}: artifact "${upload.name}" keeps ${upload.retentionDays} days, cap ${cap}`).toBeLessThanOrEqual(cap);
    }
  });
});
