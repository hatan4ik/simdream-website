import 'server-only';

import { FACILITY_INFO } from './config/facility-info';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from './http/timeouts';
import { fetchManagedWixApi, getManagedWixAppCredentials } from './wix/managed-app-auth';

const WIX_EMAIL_TRANSMISSIONS_URL = 'https://www.wixapis.com/email-transmissions/v1/email-transmissions/send';
const SENDGRID_SEND_URL = 'https://api.sendgrid.com/v3/mail/send';

function configuredSendgridApiKey(): string {
  const apiKey = process.env.SENDGRID_API_KEY?.trim() || '';
  return apiKey.startsWith('SG.') && !apiKey.includes('SG....') ? apiKey : '';
}

export function isWixNativeEmailConfigured(): boolean {
  return Boolean(getManagedWixAppCredentials());
}

export function isSendgridFallbackConfigured(): boolean {
  return Boolean(configuredSendgridApiKey());
}

/** True when Wix native Email Transmission V1 (preferred) or legacy SendGrid fallback is configured. */
export function isSendgridConfiguredNow(): boolean {
  return isWixNativeEmailConfigured() || isSendgridFallbackConfigured();
}

export function defaultSenderEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || FACILITY_INFO.contact.email;
}

export function configuredSenderEmail(): string {
  return process.env.SENDGRID_FROM_EMAIL?.trim() || defaultSenderEmail();
}

export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface SendgridMailAttachment {
  /** Base64-encoded file payload. */
  content: string;
  filename: string;
  type: string;
  disposition?: 'inline' | 'attachment';
  contentId?: string;
}

export interface SendgridMailMessage {
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  text?: string;
  html: string;
  attachments?: readonly SendgridMailAttachment[];
  /** Optional caller seed or GUID for Wix Email Transmission V1 retry deduplication (~1h window). */
  idempotencyKey?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Produces a valid RFC 4122-shaped GUID from a seed using Web Crypto (`workerd`-safe). */
async function resolveIdempotencyGuid(seed?: string): Promise<string> {
  const trimmed = seed?.trim();
  if (!trimmed) return crypto.randomUUID();
  if (UUID_RE.test(trimmed)) return trimmed;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(trimmed)));
  digest[6] = (digest[6]! & 0x0f) | 0x40;
  digest[8] = (digest[8]! & 0x3f) | 0x80;
  const hex = Array.from(digest.subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

async function sendViaWixEmailTransmission(message: SendgridMailMessage, subject: string): Promise<void> {
  const emailTransmission: Record<string, unknown> = {
    emailSubject: subject,
    emailHtmlContent: message.html,
    senderName: 'SimDream Tel Aviv',
    senderEmailAddress: message.from,
    replyTo: { emailAddress: message.replyTo ?? message.from },
    toRecipients: [{ emailAddress: message.to }],
    type: 'TRANSACTIONAL',
  };
  if (message.text) emailTransmission.emailTextContent = message.text;
  if (message.attachments && message.attachments.length > 0) {
    emailTransmission.attachments = message.attachments.map((att) => ({
      fileName: att.filename,
      contentType: att.type,
      local: { contentBase64: att.content },
    }));
  }

  const response = await fetchManagedWixApi(WIX_EMAIL_TRANSMISSIONS_URL, {
    method: 'POST',
    body: {
      emailTransmission,
      idempotencyKey: await resolveIdempotencyGuid(message.idempotencyKey),
    },
    timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
  });

  await cancelResponseBody(response);
  if (!response.ok) {
    throw new Error(`Wix Email Transmission API responded with HTTP ${response.status}.`);
  }
}

/**
 * Transactional email transport: uses native **Wix Email Transmission V1** whenever
 * Managed Wix App credentials are available (zero SendGrid dependency on Wix hosting).
 * Falls back to SendGrid v3 when Wix managed credentials are absent or fail at runtime.
 */
export async function sendSendgridMail(message: SendgridMailMessage): Promise<void> {
  const subject = message.subject.replace(/[\r\n]+/g, ' ').trim();
  const apiKey = configuredSendgridApiKey();
  if (isWixNativeEmailConfigured()) {
    try {
      await sendViaWixEmailTransmission(message, subject);
      return;
    } catch (err) {
      if (!apiKey) throw err;
      console.warn(
        '[mail] Wix Email Transmission failed; falling back to SendGrid',
        err instanceof Error ? err.message : 'unknown'
      );
    }
  }

  if (!apiKey) throw new Error('Neither Wix Email Transmission nor SendGrid is configured.');

  const content: Array<{ type: string; value: string }> = [];
  if (message.text) content.push({ type: 'text/plain', value: message.text });
  content.push({ type: 'text/html', value: message.html });

  const payload: Record<string, unknown> = {
    personalizations: [{ to: [{ email: message.to }] }],
    from: { email: message.from },
    subject,
    content,
  };
  if (message.replyTo) payload.reply_to = { email: message.replyTo };
  if (message.attachments && message.attachments.length > 0) {
    payload.attachments = message.attachments.map((att) => ({
      content: att.content,
      filename: att.filename,
      type: att.type,
      ...(att.disposition ? { disposition: att.disposition } : {}),
      ...(att.contentId ? { content_id: att.contentId } : {}),
    }));
  }

  const response = await fetch(SENDGRID_SEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
  });

  if (!response.ok) {
    await cancelResponseBody(response);
    throw new Error(`SendGrid API responded with HTTP ${response.status}.`);
  }
  await cancelResponseBody(response);
}
