import 'server-only';

import { getBearerToken } from '@/lib/auth/request-auth';

/** Re-export of the RFC 7235 case-insensitive Bearer token extractor. */
export { getBearerToken as extractBearerToken };

/**
 * Constant-time string comparison via SHA-256 digests and XOR accumulation so
 * secret length and prefix mismatches cannot leak via response timing.
 */
export async function constantTimeSecretEqual(candidate: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i]! ^ bytesB[i]!;
  }
  return diff === 0;
}

/** Returns true iff the request carries a Bearer token matching `cronSecret` in constant time. */
export async function isAuthorizedLoyaltyCronRequest(
  request: Request,
  cronSecret: string | null | undefined
): Promise<boolean> {
  if (!cronSecret) return false;
  const bearer = getBearerToken(request);
  return Boolean(bearer && (await constantTimeSecretEqual(bearer, cronSecret)));
}
