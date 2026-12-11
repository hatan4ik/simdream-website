/**
 * Enforces the Single-Source-of-Truth documentation contract and hard byte budgets
 * with zero cross-PR fingerprint/hash churn.
 *
 * Usage:
 *   npm run docs:verify
 *   npx tsx scripts/check-docs-budget.ts
 */
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

interface BudgetRule {
  file: string;
  maxBytes: number | null;
}

const REQUIRED_DOCS: readonly BudgetRule[] = [
  { file: 'AGENTS.md', maxBytes: 12 * 1024 },
  { file: 'CLAUDE.md', maxBytes: 4 * 1024 },
  { file: 'README.md', maxBytes: 10 * 1024 },
  { file: 'ARCHITECTURE.md', maxBytes: null },
  { file: 'TESTING.md', maxBytes: null },
  { file: 'SECURITY.md', maxBytes: null },
  { file: 'docs/STATE.md', maxBytes: 6 * 1024 },
  { file: 'docs/adr/README.md', maxBytes: 6 * 1024 },
];

const RETIRED_SPRAWL_FILES: readonly string[] = [
  'GENESIS.md',
  'docs/PROJECT_STATE.md',
  'docs/DECISIONS.md',
  'todo/booking-rmodel-rethinking.md',
];

const root = process.cwd();
const violations: string[] = [];

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KiB (${bytes} B)`;
}

console.log('Docs Budget & Single Source of Truth\n');
console.log(`${'File'.padEnd(32)} ${'Actual'.padEnd(24)} ${'Budget'.padEnd(26)} Status`);
console.log(`${'-'.repeat(32)} ${'-'.repeat(24)} ${'-'.repeat(26)} ------`);

for (const rule of REQUIRED_DOCS) {
  const fullPath = path.join(root, rule.file);
  const budgetLabel = rule.maxBytes === null ? 'required (no cap)' : `<= ${formatKb(rule.maxBytes)}`;

  if (!existsSync(fullPath)) {
    console.log(`${rule.file.padEnd(32)} ${'MISSING'.padEnd(24)} ${budgetLabel.padEnd(26)} FAIL`);
    violations.push(`Missing required documentation file: ${rule.file}`);
    continue;
  }

  const size = statSync(fullPath).size;
  const overBudget = rule.maxBytes !== null && size > rule.maxBytes;
  const status = overBudget ? 'FAIL' : 'OK';
  console.log(`${rule.file.padEnd(32)} ${formatKb(size).padEnd(24)} ${budgetLabel.padEnd(26)} ${status}`);

  if (overBudget && rule.maxBytes !== null) {
    violations.push(
      `Budget exceeded for ${rule.file}: ${size} bytes > ${rule.maxBytes} bytes (+${size - rule.maxBytes} B)`
    );
  }
}

for (const retired of RETIRED_SPRAWL_FILES) {
  const fullPath = path.join(root, retired);
  if (existsSync(fullPath)) {
    const size = statSync(fullPath).size;
    console.log(`${retired.padEnd(32)} ${formatKb(size).padEnd(24)} ${'RETIRED (must delete)'.padEnd(26)} FAIL`);
    violations.push(`Retired sprawl file must not exist: ${retired}`);
  }
}

if (violations.length > 0) {
  console.error('\nDocs budget check FAILED:');
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}

console.log('\nDocs budget check PASSED.');
