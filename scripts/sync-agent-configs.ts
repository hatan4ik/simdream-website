import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

/**
 * Deterministic sync & verification between Antigravity (`.agents/`) and Claude Code (`.claude/`).
 *
 * - Emits harness-native path-scoped pointer rules from `.agents/rule-sources/*.md`:
 *     • Antigravity `.agents/rules/<name>.md` uses `trigger: glob` + comma-separated `globs: "..."`
 *     • Claude Code `.claude/rules/<name>.md` uses YAML `paths: [...]`
 * - Mirrors SimDream-owned skills (`.agents/skills/simdream-*`) into `.claude/skills/simdream-*`
 *   as real deterministic file copies (no fragile symlinks that break across OSes or drift).
 *
 * Usage:
 *   npx tsx scripts/sync-agent-configs.ts          # write / sync files
 *   npx tsx scripts/sync-agent-configs.ts --check  # exit 1 if anything is missing, symlinked, or drifted
 */

interface RuleSpec {
  readonly id: string;
  readonly description: string;
  readonly globs: readonly string[];
}

const OWNED_SKILL_PREFIX = 'simdream-';

const RULE_SPECS: readonly RuleSpec[] = [
  {
    id: 'simdream-copy-i18n',
    description:
      'SimDream 7-language copy, Boeing 737 MAX terminology, fact-lock, and TS-to-JSON i18n guardrails',
    globs: [
      'lib/i18n/**',
      'lib/data/**',
      'lib/offers/**',
      'lib/discounts/birthday/copy.ts',
      'lib/legal/**',
      'lib/refund/copy/**',
      'lib/contact/preset-localizations.ts',
      'lib/scheduler/package-selector-copy.ts',
      'components/**/*copy*.ts',
      'public/data/i18n/**/*.json',
    ],
  },
];

function renderAntigravityRule(spec: RuleSpec, body: string): string {
  const globsLine = spec.globs.join(', ');
  return [
    '---',
    'trigger: glob',
    `description: ${spec.description}`,
    `globs: "${globsLine}"`,
    '---',
    '',
    body.trimStart(),
  ].join('\n');
}

function renderClaudeRule(spec: RuleSpec, body: string): string {
  const pathsLines = spec.globs.map((glob) => `  - "${glob}"`);
  return ['---', 'paths:', ...pathsLines, '---', '', body.trimStart()].join('\n');
}

function listFilesRecursive(dir: string, prefix = ''): string[] {
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(full, rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

function pathExistsOrSymlink(target: string): { exists: boolean; isSymlink: boolean; isDir: boolean } {
  try {
    const stat = lstatSync(target);
    return { exists: true, isSymlink: stat.isSymbolicLink(), isDir: stat.isDirectory() };
  } catch {
    return { exists: false, isSymlink: false, isDir: false };
  }
}

function syncTextFile(target: string, expected: string, checkOnly: boolean, drifts: string[], root: string): void {
  const rel = path.relative(root, target);
  const meta = pathExistsOrSymlink(target);
  if (meta.isSymlink) {
    if (checkOnly) {
      drifts.push(`${rel}: is a symlink (must be a real synced file)`);
      return;
    }
    unlinkSync(target);
  }
  if (meta.exists && !meta.isSymlink && !meta.isDir) {
    const actual = readFileSync(target, 'utf8');
    if (actual === expected) return;
    if (checkOnly) {
      drifts.push(`${rel}: out of date`);
      return;
    }
  } else if (checkOnly) {
    drifts.push(`${rel}: missing`);
    return;
  }
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, expected, 'utf8');
}

function syncSkillDirectory(
  sourceDir: string,
  targetDir: string,
  checkOnly: boolean,
  drifts: string[],
  root: string
): void {
  const relTarget = path.relative(root, targetDir);
  const meta = pathExistsOrSymlink(targetDir);
  if (meta.isSymlink) {
    if (checkOnly) {
      drifts.push(`${relTarget}: is a symlink (must be a deterministic directory copy)`);
      return;
    }
    unlinkSync(targetDir);
  } else if (meta.exists && !meta.isDir) {
    if (checkOnly) {
      drifts.push(`${relTarget}: is not a directory`);
      return;
    }
    rmSync(targetDir, { force: true });
  }

  const sourceFiles = listFilesRecursive(sourceDir);
  if (!checkOnly) {
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(targetDir, { recursive: true });
    for (const relFile of sourceFiles) {
      const dest = path.join(targetDir, relFile);
      mkdirSync(path.dirname(dest), { recursive: true });
      writeFileSync(dest, readFileSync(path.join(sourceDir, relFile)));
    }
    return;
  }

  if (!meta.exists) {
    drifts.push(`${relTarget}: missing directory`);
    return;
  }
  const targetFiles = listFilesRecursive(targetDir);
  const sourceSet = new Set(sourceFiles);
  for (const relFile of sourceFiles) {
    const srcBuf = readFileSync(path.join(sourceDir, relFile));
    const destPath = path.join(targetDir, relFile);
    const destMeta = pathExistsOrSymlink(destPath);
    if (!destMeta.exists || destMeta.isSymlink || destMeta.isDir) {
      drifts.push(`${relTarget}/${relFile}: missing or symlink`);
      continue;
    }
    const destBuf = readFileSync(destPath);
    if (!srcBuf.equals(destBuf)) {
      drifts.push(`${relTarget}/${relFile}: content mismatch`);
    }
  }
  for (const relFile of targetFiles) {
    if (!sourceSet.has(relFile)) {
      drifts.push(`${relTarget}/${relFile}: stale extra file`);
    }
  }
}

export function syncAgentConfigs(root: string, checkOnly: boolean): { drifts: string[]; skills: string[]; rules: string[] } {
  const drifts: string[] = [];
  const rules: string[] = [];

  for (const spec of RULE_SPECS) {
    const sourcePath = path.join(root, '.agents', 'rule-sources', `${spec.id}.md`);
    const body = readFileSync(sourcePath, 'utf8');
    const agyRulePath = path.join(root, '.agents', 'rules', `${spec.id}.md`);
    const claudeRulePath = path.join(root, '.claude', 'rules', `${spec.id}.md`);
    syncTextFile(agyRulePath, renderAntigravityRule(spec, body), checkOnly, drifts, root);
    syncTextFile(claudeRulePath, renderClaudeRule(spec, body), checkOnly, drifts, root);
    rules.push(spec.id);
  }

  const agentsSkillsRoot = path.join(root, '.agents', 'skills');
  const claudeSkillsRoot = path.join(root, '.claude', 'skills');
  const ownedSkills = readdirSync(agentsSkillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith(OWNED_SKILL_PREFIX))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  for (const skillName of ownedSkills) {
    syncSkillDirectory(
      path.join(agentsSkillsRoot, skillName),
      path.join(claudeSkillsRoot, skillName),
      checkOnly,
      drifts,
      root
    );
  }

  const ownedSkillSet = new Set(ownedSkills);
  const claudeEntries = pathExistsOrSymlink(claudeSkillsRoot).isDir
    ? readdirSync(claudeSkillsRoot, { withFileTypes: true })
    : [];
  for (const entry of claudeEntries) {
    if (!entry.name.startsWith(OWNED_SKILL_PREFIX) || ownedSkillSet.has(entry.name)) continue;
    const stalePath = path.join(claudeSkillsRoot, entry.name);
    if (checkOnly) {
      drifts.push(`${path.relative(root, stalePath)}: stale SimDream skill directory`);
    } else {
      rmSync(stalePath, { recursive: true, force: true });
    }
  }

  return { drifts, skills: ownedSkills, rules };
}

function isDirectCliRun(): boolean {
  const entry = process.argv[1];
  return Boolean(entry && path.basename(entry) === 'sync-agent-configs.ts');
}

if (isDirectCliRun()) {
  const checkOnly = process.argv.includes('--check');
  const root = process.cwd();
  const result = syncAgentConfigs(root, checkOnly);
  if (checkOnly) {
    if (result.drifts.length > 0) {
      console.error('Agent config drift detected (run `npm run agents:sync`):');
      for (const drift of result.drifts) console.error(`  - ${drift}`);
      process.exit(1);
    }
    console.log(
      `Agent configs in sync: ${result.rules.length} rule(s), ${result.skills.length} SimDream skill(s) (${result.skills.join(', ')}).`
    );
  } else {
    console.log(
      `Synced ${result.rules.length} dual-agent rule(s) and ${result.skills.length} SimDream skill(s) (${result.skills.join(', ')}).`
    );
  }
}
