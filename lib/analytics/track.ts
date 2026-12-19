import { whenConsented } from '@/lib/consent/gate';
import type { OptionalConsentCategory } from '@/lib/consent/types';

type FunnelEventName =
  | 'booking_step_viewed'
  | 'slot_recovery_clicked'
  | 'addon_tier_bump_applied'
  | 'checkout_started'
  | 'checkout_failed'
  | 'gift_format_switched'
  | 'promo_code_applied'
  | 'track_checkout_started'
  | 'b2b_inquiry_submitted';

type FunnelPrimitive = string | number | boolean;

/** Strict non-PII allow-list of property keys accepted by client telemetry. */
const ALLOWED_EVENT_KEYS: ReadonlySet<string> = new Set([
  'packageId',
  'planId',
  'audience',
  'locale',
  'theme',
  'flowType',
  'ctaPlacement',
  'ctaId',
  'step',
  'addonCount',
  'giftFormat',
  'slotRecoveryTriggered',
  'durationMinutes',
]);

const EMAIL_LIKE_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE_LIKE_RE = /(?:\+?\d[\d\s-]{6,}\d)/;

function sanitizeEventProps(props: Record<string, FunnelPrimitive | undefined>): Record<string, FunnelPrimitive> {
  const safe: Record<string, FunnelPrimitive> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || !ALLOWED_EVENT_KEYS.has(key)) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim().slice(0, 80);
      if (!trimmed || EMAIL_LIKE_RE.test(trimmed) || PHONE_LIKE_RE.test(trimmed)) continue;
      safe[key] = trimmed;
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

/**
 * Consent-gated, PII-stripped client funnel telemetry facade.
 * Dispatches `simdream:analytics` browser events only after explicit `analytics` consent,
 * allowing any vendor adapter (GA4, Plausible, PostHog) to attach without touching UI code.
 */
export function trackFunnelEvent(
  event: FunnelEventName,
  props: Record<string, FunnelPrimitive | undefined> = {},
  options: { category?: OptionalConsentCategory; store?: Parameters<typeof whenConsented>[2] } = {}
): boolean {
  const safeProps = sanitizeEventProps(props);
  return whenConsented(
    options.category ?? 'analytics',
    () => {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('simdream:analytics', { detail: { event, props: safeProps } }));
      }
    },
    options.store
  );
}
