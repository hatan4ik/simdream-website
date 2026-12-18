const encoder = new TextEncoder();

/** DOM crypto typings require a concrete ArrayBuffer, not a possibly shared backing store. */
function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const result = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(result).set(bytes);
  return result;
}

/** Lowercase hexadecimal encoding of raw bytes. */
export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

/** SHA-256 digest of a UTF-8 string as lowercase hex (optionally truncated to `hexChars`). */
export async function sha256Hex(value: string, hexChars?: number): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copyToArrayBuffer(encoder.encode(value))));
  const hex = bytesToHex(digest);
  return hexChars !== undefined ? hex.slice(0, hexChars) : hex;
}

/** Imports a raw UTF-8 secret as a Web Crypto HMAC-SHA-256 key. */
export function importHmacKey(secret: string, usages: readonly ('sign' | 'verify')[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(encoder.encode(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [...usages]
  );
}

/** Computes a raw HMAC-SHA-256 signature over a UTF-8 message. */
export async function signHmacSha256(key: CryptoKey, message: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, copyToArrayBuffer(encoder.encode(message))));
}

/** Constant-time Web Crypto HMAC-SHA-256 verification over a UTF-8 message. */
export function verifyHmacSha256(key: CryptoKey, signature: Uint8Array, message: string): Promise<boolean> {
  return crypto.subtle.verify('HMAC', key, copyToArrayBuffer(signature), copyToArrayBuffer(encoder.encode(message)));
}

/** Keyed HMAC-SHA-256 digest of a UTF-8 message as lowercase hex. */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await importHmacKey(secret, ['sign']);
  return bytesToHex(await signHmacSha256(key, message));
}
