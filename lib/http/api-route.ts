import 'server-only';

import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { requireVerifiedMember, type AuthenticatedUser } from '@/lib/auth/request-auth';
import { isProduction } from '@/lib/config/server-env';
import { NO_STORE, PRIVATE_NO_STORE, readJsonBody } from '@/lib/http/read-json-body';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import type { RateLimitRule } from '@/lib/security/rate-limit';
import { throttleRequest, throttleRules, type ThrottleScope } from '@/lib/security/throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { validationError } from '@/lib/validation';

export { NO_STORE, PRIVATE_NO_STORE };

interface PublicInquiryConfig<T, R extends { success: boolean } = { success: boolean }> {
  maxBytes: number;
  schema: z.ZodType<T>;
  scope: ThrottleScope;
  tooManyMessage: string;
  unavailableMessage: string;
  rateLimitErrorLog: string;
  deliveryErrorMessage: string;
  deliveryErrorLog?: string;
  honeypotWarnLog?: string;
  /** `true` allows simulation outside production or when `ALLOW_IN_MEMORY_STORE=true`; `'non-prod-only'` requires both. */
  allowLocalSimulation?: boolean | 'non-prod-only';
  acceptResponse: (result?: R) => NextResponse;
  deliver: (data: T) => Promise<R>;
}

/** Shared POST handler for public Dispatch inquiry and signed-form endpoints. */
export async function handlePublicInquiry<T, R extends { success: boolean } = { success: boolean }>(
  request: Request,
  config: PublicInquiryConfig<T, R>
): Promise<NextResponse> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: config.maxBytes, requireJsonContentType: true });
  if (!read.ok) return read.response;

  if (isHoneypotFilled(read.body)) {
    if (config.honeypotWarnLog) console.warn(config.honeypotWarnLog);
    return config.acceptResponse();
  }

  const parsed = config.schema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttleRequest(request, config.scope, {
    tooManyMessage: config.tooManyMessage,
    unavailableMessage: config.unavailableMessage,
    errorLogLabel: config.rateLimitErrorLog,
  });
  if (limited) return limited;

  const simulateAllowed =
    config.allowLocalSimulation === 'non-prod-only'
      ? !isProduction && process.env.ALLOW_IN_MEMORY_STORE === 'true'
      : Boolean(config.allowLocalSimulation) && (!isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true');
  if (simulateAllowed && !isSendgridConfiguredNow()) {
    return config.acceptResponse();
  }

  try {
    const delivery = await config.deliver(parsed.data);
    if (delivery.success) return config.acceptResponse(delivery);
  } catch {
    // Fixed text only below: upstream errors may echo submitted contact details.
  }
  if (config.deliveryErrorLog) console.error(config.deliveryErrorLog);
  return NextResponse.json({ error: config.deliveryErrorMessage }, { status: 503, headers: NO_STORE });
}

interface WixCheckoutPostConfig<T> {
  maxBytes?: number;
  scope: ThrottleScope;
  /** When true, throttles after readiness/validation instead of before body parsing. */
  throttleAfterValidation?: boolean;
  /** Optional override for rate-limit response headers (defaults to `PRIVATE_NO_STORE`). */
  throttleHeaders?: Record<string, string>;
  schema: z.ZodType<T>;
  isConfigured: () => boolean;
  unavailableMessage: string;
  failureLogLabel: string;
  failureMessage: string;
  /** Optional pre-validation rejection hook (e.g. rejecting `kind: 'booking'` with HTTP 409). */
  rejectBody?: (body: unknown) => NextResponse | null;
  /** Maps known domain/checkout errors to an HTTP response, or returns `null` for generic 503 handling. */
  mapError?: (error: unknown) => NextResponse | null;
  execute: (data: T) => Promise<unknown>;
}

/** Shared same-origin `private, no-store` POST handler for Wix hosted checkout initialization routes. */
export async function handleWixCheckoutPost<T>(
  request: Request,
  config: WixCheckoutPostConfig<T>
): Promise<NextResponse> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  if (!config.throttleAfterValidation) {
    const limited = await throttleRequest(request, config.scope, { headers: config.throttleHeaders ?? PRIVATE_NO_STORE });
    if (limited) return limited;
  }

  const read = await readJsonBody(request, { maxBytes: config.maxBytes ?? 16 * 1024, requireJsonContentType: true });
  if (!read.ok) return read.response;

  const rejected = config.rejectBody?.(read.body);
  if (rejected) return rejected;

  const parsed = config.schema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400, headers: PRIVATE_NO_STORE });
  }

  if (!config.isConfigured()) {
    return NextResponse.json({ error: config.unavailableMessage }, { status: 503, headers: PRIVATE_NO_STORE });
  }

  if (config.throttleAfterValidation) {
    const limited = await throttleRequest(request, config.scope, { headers: config.throttleHeaders ?? PRIVATE_NO_STORE });
    if (limited) return limited;
  }

  try {
    const result = await config.execute(parsed.data);
    return NextResponse.json(result, { status: 201, headers: PRIVATE_NO_STORE });
  } catch (error) {
    const mapped = config.mapError?.(error);
    if (mapped) return mapped;
    console.error(config.failureLogLabel, error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: config.failureMessage }, { status: 503, headers: PRIVATE_NO_STORE });
  }
}

interface PrivateJsonPostBaseOptions<T> {
  scope: ThrottleScope;
  tooManyMessage: string;
  maxBytes?: number;
  schema: z.ZodType<T>;
  invalidBodyMessage: string;
  /** Optional readiness/feature-flag check executed after auth and before body parsing. */
  checkReady?: () => NextResponse | null;
  /** When true, rejects payloads with a filled decoy honeypot field (`follow_up_note`) with HTTP 400. */
  rejectHoneypot?: boolean;
  /** Optional subject-keyed rate-limit rules evaluated after schema validation (e.g. per-code or per-target). */
  extraRules?: (data: T) => readonly RateLimitRule[];
}

interface PrivateJsonPostAuthMessages {
  logContext: string;
  unavailableError: string;
  unverifiedError: string;
}

type PrivateJsonReply = (body: unknown, status?: number) => NextResponse;

/**
 * Shared guard wrapper for same-origin `private, no-store` JSON POST routes:
 * `rejectCrossOrigin` -> `throttleRequest` -> optional `requireVerifiedMember` -> optional `checkReady`
 * -> `readJsonBody` -> `schema.safeParse`.
 */
export async function withPrivateJsonPost<T>(
  request: Request,
  options: PrivateJsonPostBaseOptions<T> & { auth: PrivateJsonPostAuthMessages },
  handler: (ctx: { data: T; user: AuthenticatedUser; json: PrivateJsonReply }) => Promise<NextResponse>
): Promise<NextResponse>;
export async function withPrivateJsonPost<T>(
  request: Request,
  options: PrivateJsonPostBaseOptions<T> & { auth?: undefined },
  handler: (ctx: { data: T; json: PrivateJsonReply }) => Promise<NextResponse>
): Promise<NextResponse>;
export async function withPrivateJsonPost<T>(
  request: Request,
  options: PrivateJsonPostBaseOptions<T> & { auth?: PrivateJsonPostAuthMessages },
  handler: (ctx: { data: T; user: AuthenticatedUser; json: PrivateJsonReply }) => Promise<NextResponse>
): Promise<NextResponse> {
  const json: PrivateJsonReply = (body, status = 200) => NextResponse.json(body, { status, headers: PRIVATE_NO_STORE });

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const limited = await throttleRequest(request, options.scope, {
    tooManyMessage: options.tooManyMessage,
    headers: PRIVATE_NO_STORE,
  });
  if (limited) return limited;

  let user: AuthenticatedUser | undefined;
  if (options.auth) {
    const auth = await requireVerifiedMember(request, options.auth);
    if (!auth.ok) return auth.response;
    user = auth.user;
  }

  const notReady = options.checkReady?.();
  if (notReady) return notReady;

  const body = await readJsonBody(request, { maxBytes: options.maxBytes ?? 4 * 1024, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  if (options.rejectHoneypot && isHoneypotFilled(body.body)) {
    return json({ error: options.invalidBodyMessage }, 400);
  }

  const parsed = options.schema.safeParse(body.body);
  if (!parsed.success) return json({ error: options.invalidBodyMessage }, 400);

  if (options.extraRules) {
    const extra = options.extraRules(parsed.data);
    if (extra.length > 0) {
      const extraLimited = await throttleRules(extra, {
        tooManyMessage: options.tooManyMessage,
        headers: PRIVATE_NO_STORE,
      });
      if (extraLimited) return extraLimited;
    }
  }

  return handler({ data: parsed.data, user: user as AuthenticatedUser, json });
}
