import { sanitizeAdminErrorMessage } from './admin-customer-rules';

export type WixFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface WixHttpResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function wixRequestJson<T>(
  fetcher: WixFetcher,
  url: string,
  options: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; fallbackError: string }
): Promise<WixHttpResult<T>> {
  const headers: Record<string, string> = {};
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  let res: Response;
  try {
    res = await fetcher(url, { method: options.method, headers, ...(body !== undefined ? { body } : {}) });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Network error';
    return { ok: false, status: 0, error: `${options.fallbackError} (${reason}).` };
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    return { ok: false, status: res.status, error: sanitizeAdminErrorMessage(res.status, options.fallbackError) };
  }
  if (res.status === 204) return { ok: true, status: res.status, data: {} as T };
  try {
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: true, status: res.status, data: {} as T };
  }
}

export function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function num(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function optNum(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function isoOrString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && '$date' in value) {
    const inner = (value as { $date?: unknown }).$date;
    if (typeof inner === 'string') return inner.trim();
  }
  return '';
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
