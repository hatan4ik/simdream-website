import 'server-only';

import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { requireVerifiedMember, type AuthenticatedUser } from '@/lib/auth/request-auth';
import { isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import type { RateLimitRule } from '@/lib/security/rate-limit';
import { throttleRequest, throttleRules, type ThrottleScope } from '@/lib/security/throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { validationError } from '@/lib/validation';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
export const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

interface PublicInquiryConfig<T> {
  maxBytes: number;
  schema: z.ZodType<T>;
  scope: ThrottleScope;
  tooManyMessage: string;
  unavailableMessage: string;
  rateLimitErrorLog: string;
  deliveryErrorMessage: string;
  deliveryErrorLog?: string;
  honeypotWarnLog?: string;
  allowLocalSimulation?: boolean;
  acceptResponse: () => NextResponse;
  deliver: (data: T) => Promise<{ success: boolean }>;
}

/** Shared POST handler for public Dispatch inquiry forms (contact, workshops, ground-school). */
export async function handlePublicInquiry<T>(
  request: Request,
  config: PublicInquiryConfig<T>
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

  if (
    config.allowLocalSimulation &&
    !isSendgridConfiguredNow() &&
    (!isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true')
  ) {
    return config.acceptResponse();
  }

  try {
    const delivery = await config.deliver(parsed.data);
    if (delivery.success) return config.acceptResponse();
  } catch {
    // Fixed text only below: upstream errors may echo submitted contact details.
  }
  if (config.deliveryErrorLog) console.error(config.deliveryErrorLog);
  return NextResponse.json({ error: config.deliveryErrorMessage }, { status: 503, headers: NO_STORE });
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
