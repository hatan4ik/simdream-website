import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// .claude/hooks/block-main-commit.sh must block a real `git commit` whose TARGET repository is on main,
// and nothing else. It used to match the words "git commit" anywhere in the command text and then read
// the branch of the shell's starting directory, so it blocked work in a clone on a devel/ branch while
// the main checkout was on main (2026-11-24).
const HOOK = resolve(process.cwd(), '.claude/hooks/block-main-commit.sh');

const GIT_ISOLATED_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};

let root: string;
let onMain: string;
let onDevel: string;

function initRepo(directory: string, branch: string) {
  execFileSync('git', ['init', '-q', '-b', branch, directory], { env: GIT_ISOLATED_ENV });
}

function runRawHook(input: string): Promise<{ status: number | null; stderr: string }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('bash', [HOOK], { env: GIT_ISOLATED_ENV, stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (status) => {
      resolvePromise({ status, stderr });
    });
    child.stdin.end(input);
  });
}

function runHook(command: string, cwd: string, extra: Record<string, unknown> = {}) {
  const input = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd, tool_input: { command }, ...extra });
  return runRawHook(input);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'main-commit-hook-'));
  onMain = join(root, 'on-main');
  onDevel = join(root, 'on-devel');
  initRepo(onMain, 'main');
  initRepo(onDevel, 'devel/topic');
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe.concurrent('block-main-commit hook', () => {
  it('blocks a commit when the shell runs in a repository on main', async () => {
    const result = await runHook('git commit -m "x"', onMain);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Blocked: committing on main');
  });

  it('allows a commit on a devel branch', async () => {
    expect((await runHook('git commit -m "x"', onDevel)).status).toBe(0);
  });

  it('judges the repository the commit targets (-C), not the directory the shell starts in', async () => {
    const [toDevel, toMain, toMainQuoted] = await Promise.all([
      runHook(`git -C ${onDevel} commit -m "x"`, onMain),
      runHook(`git -C ${onMain} commit -m "x"`, onDevel),
      runHook(`git -C "${onMain}" -c user.name=a commit -m "x"`, onDevel),
    ]);
    expect(toDevel.status).toBe(0);
    expect(toMain.status).toBe(2);
    expect(toMainQuoted.status).toBe(2);
  });

  it('follows a preceding cd and simple variable assignments', async () => {
    const [cdMain, cdDevel, varMain, varDevel] = await Promise.all([
      runHook(`cd ${onMain} && git commit -m "x"`, onDevel),
      runHook(`cd ${onDevel} && git commit -m "x"`, onMain),
      runHook(`D=${onMain}; git -C $D commit -m "x"`, onDevel),
      runHook(`D=${onDevel}; git -C "$D" add a && git -C $D commit -m "x"`, onMain),
    ]);
    expect(cdMain.status).toBe(2);
    expect(cdDevel.status).toBe(0);
    expect(varMain.status).toBe(2);
    expect(varDevel.status).toBe(0);
  });

  it('catches a commit later in a chained command', async () => {
    const [andChain, semiChain] = await Promise.all([
      runHook('git add -A && git commit -m "x"', onMain),
      runHook('npm test; git commit -m "x"', onMain),
    ]);
    expect(andChain.status).toBe(2);
    expect(semiChain.status).toBe(2);
  });

  it('does not react to the words "git commit" in text, messages or heredocs', async () => {
    const results = await Promise.all([
      runHook('echo "remember to run git commit later"', onMain),
      runHook('python3 - <<EOF\nprint("the hook matches `git commit` text")\nEOF', onMain),
      runHook('gh pr create --title "stop blocking git commit" --body "git commit"', onMain),
      runHook('grep -rn "git commit" docs', onMain),
    ]);
    for (const result of results) expect(result.status).toBe(0);
  });

  it('ignores other git commands and unrelated commands', async () => {
    const results = await Promise.all([
      runHook('git status', onMain),
      runHook('git log --oneline -3', onMain),
      runHook('npm run build', onMain),
    ]);
    for (const result of results) expect(result.status).toBe(0);
  });

  it('allows what it cannot resolve; .githooks/pre-commit is the backstop', async () => {
    const results = await Promise.all([
      runHook('git -C $UNKNOWN commit -m "x"', onMain),
      runHook('git commit -m "x"', join(root, 'does-not-exist')),
      runHook(`git -C ${join(root, 'nope')} commit -m "x"`, onMain),
    ]);
    for (const result of results) expect(result.status).toBe(0);
  });

  it('survives malformed input', async () => {
    const [malformed, empty] = await Promise.all([runRawHook('not json commit'), runRawHook('')]);
    expect(malformed.status).toBe(0);
    expect(empty.status).toBe(0);
  });
});
