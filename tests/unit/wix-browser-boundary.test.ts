import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { importEdges, importEdgesOf, rel } from './_support/import-graph';
import { parseSource, REPO_ROOT, sourceFiles, walk } from './_support/source';

const file = (repoRelative: string) => path.join(REPO_ROOT, repoRelative);
const planted = (repoRelative: string, text: string) => parseSource(file(repoRelative), text);

const SHARED_MODULE = file('lib/wix/cart-v2-shared.ts');
const BIRTHDAY_PRICING_CONFIG = file('lib/wix/birthday-pricing-config.ts');
const SERVER_ADAPTERS = [file('lib/wix/gift-cards.ts')];
const BROWSER_ADAPTERS = [
  file('lib/wix/booking-checkout-client.ts'),
  file('lib/wix/cart-v2-client.ts'),
  ...sourceFiles('lib/booking/client'),
];
const ENVIRONMENT_FREE = [SHARED_MODULE, file('lib/wix/checkout-prefill.ts'), ...BROWSER_ADAPTERS];
const SERVER_MODULES: Readonly<Record<string, string>> = {
  'lib/wix/birthday-pricing-config.ts': 'reads pricing provider secrets',
  'lib/wix/gift-cards.ts': 'server Gift Card adapter',
  'lib/wix/client.ts': 'server anonymous-visitor client',
  'lib/sendgrid.ts': 'reads SENDGRID_API_KEY',
};

type ImportGraph = ReadonlyMap<string, readonly string[]>;

function valueGraph(edges: ReturnType<typeof importEdges>): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  for (const edge of edges) {
    if (!edge.typeOnly) graph.set(edge.from, [...(graph.get(edge.from) ?? []), edge.to]);
  }
  return graph;
}

const valueImports = valueGraph(importEdges());

function hasUseClientDirective(source: ts.SourceFile): boolean {
  for (const stmt of source.statements) {
    if (!ts.isExpressionStatement(stmt) || !ts.isStringLiteral(stmt.expression)) return false;
    if (stmt.expression.text === 'use client') return true;
  }
  return false;
}

const CLIENT_ENTRIES = [
  ...new Set([
    ...sourceFiles('app', 'components', 'lib').filter((entry) => hasUseClientDirective(parseSource(entry))),
    ...BROWSER_ADAPTERS,
    SHARED_MODULE,
  ]),
];

function reachableFrom(entries: readonly string[], graph: ImportGraph = valueImports): Map<string, string | null> {
  const reachedBy = new Map<string, string | null>(entries.map((entry) => [entry, null]));
  const queue = [...entries];
  for (let current = queue.shift(); current; current = queue.shift()) {
    for (const next of graph.get(current) ?? []) {
      if (reachedBy.has(next)) continue;
      reachedBy.set(next, current);
      queue.push(next);
    }
  }
  return reachedBy;
}

function importChain(reachedBy: Map<string, string | null>, target: string): string {
  const names: string[] = [];
  for (let at: string | null | undefined = target; at; at = reachedBy.get(at)) names.unshift(rel(at));
  return names.join(' -> ');
}

const serverModulesReached = (reach: Map<string, string | null>) =>
  Object.keys(SERVER_MODULES).map(file).filter((target) => reach.has(target)).map((target) => importChain(reach, target));

const importsServerOnly = (source: ts.SourceFile) =>
  source.statements.some((s) => ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && s.moduleSpecifier.text === 'server-only');

function processReferences(source: ts.SourceFile): string[] {
  const found: string[] = [];
  walk(source, (node) => {
    const mentions =
      (ts.isIdentifier(node) && node.text === 'process') ||
      (ts.isStringLiteralLike(node) && node.text === 'process' && ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node);
    if (!mentions) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    found.push(`${line + 1}: ${node.parent.getText(source)}`);
  });
  return found;
}

function valueImportSpecifiers(source: ts.SourceFile): string[] {
  return source.statements.flatMap((stmt) => {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) return [];
    const clause = stmt.importClause;
    const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : null;
    const typeOnly = clause !== undefined && (clause.isTypeOnly || (!clause.name && named !== null && named.length > 0 && named.every((el) => el.isTypeOnly)));
    return typeOnly ? [] : [stmt.moduleSpecifier.text];
  });
}

const PLANTED_ENVIRONMENT_READS = [
  'export const key = process.env.WIX_API_KEY;',
  "export const key = process.env['WIX_API_KEY'];",
  'export const key = process?.env?.WIX_API_KEY;',
  'const { env } = process;\nexport const key = env.WIX_API_KEY;',
  'const { env: { WIX_API_KEY } } = process;\nexport const key = WIX_API_KEY;',
  'const proc = process;\nexport const key = proc.env.WIX_API_KEY;',
  "export const key = process['env'].WIX_API_KEY;",
  'export const key = globalThis.process.env.WIX_API_KEY;',
  "export const key = globalThis['process'].env.WIX_API_KEY;",
  'export const all = Object.entries(process.env);',
];

function plantedClientReach(imports: string): Map<string, string | null> {
  const entry = file('components/planted/Planted.tsx');
  const graph = new Map(valueImports);
  for (const [from, targets] of valueGraph(importEdgesOf(entry, planted(rel(entry), `'use client';\n${imports}\n`)))) graph.set(from, targets);
  return reachableFrom([entry], graph);
}

const browserReach = reachableFrom(CLIENT_ENTRIES);

describe('the Wix browser boundary', () => {
  it('walks real client entries into lib/wix and detects guarded server markers', () => {
    const entries = CLIENT_ENTRIES.map(rel);
    expect(entries.length).toBeGreaterThan(50);
    expect(entries).toContain('lib/wix/member-client.ts');
    expect(entries).toContain('lib/booking/client/wix-checkout-cart.ts');
    const reached = [...browserReach.keys()].map(rel);
    expect(reached).toContain('lib/wix/checkout-prefill.ts');
    expect(reached).toContain('lib/wix/catalog.ts');

    expect(reachableFrom([file('app/api/wix/birthday/claim/route.ts')]).has(BIRTHDAY_PRICING_CONFIG)).toBe(true);
    expect(importsServerOnly(parseSource(file('lib/wix/booking-checkout.ts')))).toBe(true);
    expect(processReferences(parseSource(BIRTHDAY_PRICING_CONFIG))).not.toEqual([]);
    expect(processReferences(planted('lib/wix/planted.ts', "// process.env.WIX_API_KEY\nexport const label = 'process.env';\n"))).toEqual([]);
  });

  it.each(PLANTED_ENVIRONMENT_READS)('catches planted environment read %j', (code) => {
    expect(processReferences(planted('lib/wix/planted.ts', code))).not.toEqual([]);
  });

  it.each(Object.keys(SERVER_MODULES))('catches planted browser import of %s', (target) => {
    const specifier = `@/${target.replace(/\.tsx?$/, '')}`;
    expect(serverModulesReached(plantedClientReach(`import * as planted from '${specifier}';`))).toContain(`components/planted/Planted.tsx -> ${target}`);
  });

  it('catches transitive server imports and unresolvable specifiers while allowing packages/assets', () => {
    expect(serverModulesReached(plantedClientReach("import { listWixServices } from '@/lib/wix/bookings';"))).toContain(
      'components/planted/Planted.tsx -> lib/wix/bookings.ts -> lib/wix/client.ts'
    );
    const at = 'lib/wix/planted.ts';
    for (const [code, msg] of [
      ["import { a } from './does-not-exist';", "lib/wix/planted.ts: cannot resolve import './does-not-exist'"],
      ["export * from '@/lib/wix/does-not-exist';", "cannot resolve import '@/lib/wix/does-not-exist'"],
      ["const late = () => import('../does-not-exist');", "cannot resolve import '../does-not-exist'"],
    ]) {
      expect(() => importEdgesOf(file(at), planted(at, code))).toThrow(msg);
    }
    expect(() => importEdgesOf(file(at), planted(at, "import { a } from '@/lib/wix/client';"))).not.toThrow();
    expect(importEdgesOf(file(at), planted(at, "import config from '../../wix.config.json';\nimport { z } from 'zod';"))).toEqual([]);
  });

  it('keeps Cart V2 adapters on the shared value-free module and blocks server-only / server modules from browser reach', () => {
    for (const adapter of [file('lib/wix/booking-checkout-client.ts'), file('lib/wix/cart-v2-client.ts'), ...SERVER_ADAPTERS]) {
      expect(valueImports.get(adapter) ?? [], rel(adapter)).toContain(SHARED_MODULE);
    }
    const shared = parseSource(SHARED_MODULE);
    expect(valueImportSpecifiers(shared)).toEqual([]);
    expect(importsServerOnly(shared)).toBe(false);
    expect([...browserReach.keys()].filter((r) => importsServerOnly(parseSource(r))).map((r) => importChain(browserReach, r))).toEqual([]);
    expect(serverModulesReached(browserReach)).toEqual([]);
  });

  it('keeps CI CLI scripts free of server-only imports outside Next.js', () => {
    const cliScripts = [
      file('scripts/check-wix-blog-languages.ts'),
      file('scripts/check-wix-benefit-pools.ts'),
      file('lib/wix/gift-cards.ts'),
    ];
    const cliGraph = new Map(valueImports);
    const pending = [...cliScripts];
    while (pending.length > 0) {
      const current = pending.shift()!;
      if (cliGraph.has(current)) continue;
      const targets = valueGraph(importEdgesOf(current)).get(current) ?? [];
      cliGraph.set(current, targets);
      for (const next of targets) {
        if (!cliGraph.has(next)) pending.push(next);
      }
    }
    const cliReach = reachableFrom(cliScripts, cliGraph);
    expect(cliReach.has(file('lib/wix/client.ts'))).toBe(true);
    expect(cliReach.has(file('lib/wix/http.ts'))).toBe(true);
    expect(cliReach.has(file('lib/wix/gift-cards.ts'))).toBe(true);
    expect(cliReach.has(file('lib/wix/gift-certificate-codec.ts'))).toBe(true);
    expect(
      [...cliReach.keys()].filter((r) => importsServerOnly(parseSource(r))).map((r) => importChain(cliReach, r))
    ).toEqual([]);
  });

  it.each(ENVIRONMENT_FREE.map((m) => [rel(m), m] as const))('%s never mentions process', (_name, m) => {
    expect(processReferences(parseSource(m))).toEqual([]);
  });
});
