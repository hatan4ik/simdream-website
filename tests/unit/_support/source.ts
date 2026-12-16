import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { vi } from 'vitest';

export const CF_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');

/** Runs `run` with `node:fs/promises.readFile` failing with ENOENT (simulating Cloudflare workerd with no public/ disk). */
export async function withDiskAbsent<T>(run: () => Promise<T>): Promise<T> {
  vi.resetModules();
  vi.doMock('node:fs/promises', () => ({
    readFile: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
  }));
  try {
    return await run();
  } finally {
    delete (globalThis as Record<symbol, unknown>)[CF_CONTEXT_SYMBOL];
    vi.doUnmock('node:fs/promises');
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
}

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Every .ts/.tsx file under the given repo-relative directories. */
export function sourceFiles(...directories: string[]): string[] {
  const walk = (directory: string): string[] =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full);
      return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [full] : [];
    });
  return directories.flatMap((directory) => walk(path.join(REPO_ROOT, directory)));
}

const parsedSourceCache = new Map<string, ts.SourceFile>();

export function parseSource(file: string, text?: string): ts.SourceFile {
  if (text === undefined) {
    const cached = parsedSourceCache.get(file);
    if (cached) return cached;
    const parsed = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    parsedSourceCache.set(file, parsed);
    return parsed;
  }
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

export function location(node: ts.Node): string {
  const source = node.getSourceFile();
  const { line } = source.getLineAndCharacterOfPosition(node.getStart());
  return `${path.relative(REPO_ROOT, source.fileName)}:${line + 1}`;
}

export function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  node.forEachChild((child) => walk(child, visit));
}

/** Literal text a node renders or produces: string literals, template chunks and JSX text. */
export function literalTexts(node: ts.Node): string[] {
  const texts: string[] = [];
  walk(node, (child) => {
    if (
      ts.isStringLiteral(child) ||
      ts.isNoSubstitutionTemplateLiteral(child) ||
      ts.isTemplateHead(child) ||
      ts.isTemplateMiddle(child) ||
      ts.isTemplateTail(child) ||
      ts.isJsxText(child)
    ) {
      texts.push(child.text);
    }
  });
  return texts;
}
