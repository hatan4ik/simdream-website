import 'server-only';

import { WixUpstreamError } from './managed-app-auth';

interface WixCursorPage<T> {
  items: readonly T[];
  hasNext: boolean;
  nextCursor?: string | null;
  /** Optional early-stop signal (e.g. caller already collected enough items). */
  stop?: boolean;
}

interface WixOffsetPage<T> {
  items: readonly T[];
  hasMore: boolean;
  /** Optional early-stop signal (e.g. passed a date cutoff). */
  stop?: boolean;
}

interface SharedPaginationOptions {
  maxPages: number;
  /** Total deadline budget in milliseconds (ignored if `deadlineAtMs` is set). */
  timeoutMs?: number;
  /** Explicit absolute deadline timestamp in ms (useful when sharing one budget across batches). */
  deadlineAtMs?: number;
  /** When true, missing cursor (while `hasNext` is true) or exceeding `maxPages` throws via `onError(502, ...)`. */
  strict?: boolean;
  /** When true, timeout stops pagination with `truncated: true` instead of throwing 504. */
  stopOnTimeout?: boolean;
  /** Custom error factory for deadline (504) and strict pagination (502) failures. */
  onError?: (status: number, message: string) => Error;
  /** Human-readable operation label for default error messages. */
  operation?: string;
}

interface PaginateWixCursorOptions<T> extends SharedPaginationOptions {
  fetchPage: (ctx: { page: number; cursor: string | undefined; remainingMs: number }) => Promise<WixCursorPage<T>>;
}

interface PaginateWixOffsetOptions<T> extends SharedPaginationOptions {
  pageSize: number;
  /** When true, advances `offset` by `items.length` rather than `page * pageSize`. */
  advanceByCount?: boolean;
  fetchPage: (ctx: { page: number; offset: number; remainingMs: number }) => Promise<WixOffsetPage<T>>;
}

interface PaginatedResult<T> {
  items: T[];
  truncated: boolean;
}

function makePaginationError(options: SharedPaginationOptions, status: number, message: string): Error {
  return options.onError ? options.onError(status, message) : new WixUpstreamError(message, status);
}

function checkDeadline(
  options: SharedPaginationOptions,
  deadlineAtMs: number | undefined,
  page: number
): { timedOut: boolean; remainingMs: number } {
  if (deadlineAtMs === undefined) return { timedOut: false, remainingMs: Infinity };
  const remainingMs = deadlineAtMs - Date.now();
  if (remainingMs <= 0 && (!options.stopOnTimeout || page > 0)) {
    if (options.stopOnTimeout) return { timedOut: true, remainingMs: 0 };
    const op = options.operation ?? 'Wix query';
    throw makePaginationError(options, 504, `${op} exceeded the total read deadline.`);
  }
  return { timedOut: false, remainingMs: Math.max(1, remainingMs) };
}

async function runPaginatedLoop<T>(
  options: SharedPaginationOptions,
  step: (ctx: { page: number; remainingMs: number; count: number }) => Promise<{
    items: readonly T[];
    done: boolean;
    truncate?: boolean;
  }>
): Promise<PaginatedResult<T>> {
  const maxPages = Math.max(1, options.maxPages);
  const deadlineAtMs = options.deadlineAtMs ?? (options.timeoutMs !== undefined ? Date.now() + options.timeoutMs : undefined);
  const items: T[] = [];
  let truncated = false;

  for (let page = 0; page < maxPages; page += 1) {
    const { timedOut, remainingMs } = checkDeadline(options, deadlineAtMs, page);
    if (timedOut) {
      truncated = true;
      break;
    }
    const result = await step({ page, remainingMs, count: items.length });
    items.push(...result.items);
    if (result.done) {
      truncated = Boolean(result.truncate);
      break;
    }
    if (page === maxPages - 1) {
      truncated = true;
      break;
    }
  }

  if (truncated && options.strict) {
    const op = options.operation ?? 'Wix query';
    throw makePaginationError(options, 502, `${op} exceeded the safe ${maxPages}-page limit.`);
  }
  return { items, truncated };
}

/** Shared cursor-based Wix pagination with deadline enforcement and optional strict truncation/cursor guards. */
export function paginateWixCursor<T>(options: PaginateWixCursorOptions<T>): Promise<PaginatedResult<T>> {
  let cursor: string | undefined;
  return runPaginatedLoop<T>(options, async ({ page, remainingMs }) => {
    const result = await options.fetchPage({ page, cursor, remainingMs });
    if (result.stop || !result.hasNext) return { items: result.items, done: true };
    const next = result.nextCursor?.trim();
    if (!next) {
      if (options.strict) {
        const op = options.operation ?? 'Wix query';
        throw makePaginationError(options, 502, `${op} reported another page without a cursor.`);
      }
      return { items: result.items, done: true, truncate: true };
    }
    cursor = next;
    return { items: result.items, done: false };
  });
}

/** Shared offset-based Wix pagination with deadline enforcement and optional strict truncation guard. */
export function paginateWixOffset<T>(options: PaginateWixOffsetOptions<T>): Promise<PaginatedResult<T>> {
  return runPaginatedLoop<T>(options, async ({ page, remainingMs, count }) => {
    const pageOffset = options.advanceByCount ? count : page * options.pageSize;
    const result = await options.fetchPage({ page, offset: pageOffset, remainingMs });
    return { items: result.items, done: Boolean(result.stop || !result.hasMore) };
  });
}
