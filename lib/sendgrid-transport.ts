import 'server-only';

import { FACILITY_INFO } from './config/facility-info';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from './http/timeouts';

const SENDGRID_SEND_URL = 'https://api.sendgrid.com/v3/mail/send';

function configuredSendgridApiKey(): string {
  const apiKey = process.env.SENDGRID_API_KEY?.trim() || '';
  return apiKey.startsWith('SG.') && !apiKey.includes('SG....') ? apiKey : '';
}

export function isSendgridConfiguredNow(): boolean {
  return Boolean(configuredSendgridApiKey());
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
}

/**
 * Minimal SendGrid v3 Mail Send transport using native `fetch` with a hard timeout.
 * Replaces `@sendgrid/mail` (+ `@sendgrid/client` + `axios`), dropping ~395 KB from the Wix Worker.
 */
export async function sendSendgridMail(message: SendgridMailMessage): Promise<void> {
  const apiKey = configuredSendgridApiKey();
  if (!apiKey) throw new Error('SendGrid is not configured.');

  const content: Array<{ type: string; value: string }> = [];
  if (message.text) content.push({ type: 'text/plain', value: message.text });
  content.push({ type: 'text/html', value: message.html });

  const payload: Record<string, unknown> = {
    personalizations: [{ to: [{ email: message.to }] }],
    from: { email: message.from },
    subject: message.subject.replace(/[\r\n]+/g, ' ').trim(),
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
