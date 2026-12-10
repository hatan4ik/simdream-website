import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The runner bootstrap tool must stay valid bash and keep its documented surface (scripts/ci-runner/README.md). */
describe('ci-runner bootstrap script', () => {
  it('parses as bash and keeps the documented subcommands', () => {
    execFileSync('bash', ['-n', 'scripts/ci-runner/runner.sh']);
    const script = readFileSync('scripts/ci-runner/runner.sh', 'utf8');
    for (const subcommand of ['check', 'up', 'down', 'status', 'enable', 'disable']) {
      expect(script, `subcommand ${subcommand}`).toMatch(new RegExp(`^${subcommand}\\)`, 'm'));
    }
    // The token flows through the process environment only: never echoed, never redirected to a file.
    expect(script).not.toMatch(/ACCESS_TOKEN[^\n]*>\s*\S|echo[^\n]*ACCESS_TOKEN|printf[^\n]*ACCESS_TOKEN/);
    // The two hosts the baselines were proven on; anything else must refuse rather than lie in its labels.
    expect(script).toContain('x86_64');
    expect(script).toContain('aarch64');
  });

  it('keeps compose parametrized so the script controls labels and names', () => {
    const compose = readFileSync('scripts/ci-runner/compose.yml', 'utf8');
    expect(compose).toContain('${RUNNER_LABELS:-');
    expect(compose).toContain('${RUNNER_NAME_PREFIX:-');
    expect(compose).toContain('${ACCESS_TOKEN:-}');
  });
});
