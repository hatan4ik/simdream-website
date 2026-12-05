import { lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncAgentConfigs } from '@/scripts/sync-agent-configs';
import { REPO_ROOT } from './_support/source';

describe('dual-agent config sync (.agents <-> .claude)', () => {
  it('keeps Antigravity and Claude Code rules and SimDream-owned skills strictly in sync with zero symlinks', () => {
    const result = syncAgentConfigs(REPO_ROOT, true);
    expect(result.rules).toContain('simdream-copy-i18n');
    expect(result.skills).toEqual([
      'simdream-copy-i18n',
      'simdream-docs-sync',
      'simdream-marketing-art-direction',
    ]);
    expect(result.drifts).toEqual([]);
  });

  it('emits harness-native frontmatter for Antigravity (.agents/rules) and Claude Code (.claude/rules)', () => {
    const agyRule = readFileSync(path.join(REPO_ROOT, '.agents/rules/simdream-copy-i18n.md'), 'utf8');
    const claudeRule = readFileSync(path.join(REPO_ROOT, '.claude/rules/simdream-copy-i18n.md'), 'utf8');

    expect(agyRule).toMatch(/^---\ntrigger: glob\ndescription: .+\nglobs: ".+"\n---/);
    expect(agyRule).toContain('NEVER hand-edit `public/data/i18n/*.json`');

    expect(claudeRule).toMatch(/^---\npaths:\n  - "lib\/i18n\/\*\*"/);
    expect(claudeRule).not.toContain('trigger: glob');
    expect(claudeRule).toContain('NEVER hand-edit `public/data/i18n/*.json`');
  });

  it('stores SimDream-owned Claude skills as real directories rather than symlinks', () => {
    for (const skill of ['simdream-copy-i18n', 'simdream-docs-sync', 'simdream-marketing-art-direction']) {
      const skillDir = path.join(REPO_ROOT, '.claude/skills', skill);
      const stat = lstatSync(skillDir);
      expect(stat.isSymbolicLink()).toBe(false);
      expect(stat.isDirectory()).toBe(true);
    }
  });
});
