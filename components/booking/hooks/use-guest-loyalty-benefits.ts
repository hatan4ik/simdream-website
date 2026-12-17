'use client';

import { useEffect, useRef, useState } from 'react';
import { isValidEmail } from '@/components/crew-club/voucher-converter-helpers';
import { useAuth } from '@/lib/auth/auth-context';
import type { GuestLoyaltyBenefitKind } from '@/lib/loyalty/guest-benefits-copy';

const MIN_PHONE_DIGITS = 9;
const DEBOUNCE_MS = 500;
const VALID_BENEFIT_KINDS = new Set<GuestLoyaltyBenefitKind>(['points', 'vouchers', 'rank_perks']);

interface UseGuestLoyaltyBenefitsArgs {
  enabled: boolean;
  pilotEmail?: string;
  pilotPhone?: string;
}

export interface GuestLoyaltyBenefits {
  hasBenefits: boolean;
  benefitKinds: readonly GuestLoyaltyBenefitKind[];
}

interface GuestBenefitsLookupRequest {
  key: string;
  body: { email?: string; phone?: string };
}

const EMPTY_BENEFITS: GuestLoyaltyBenefits = {
  hasBenefits: false,
  benefitKinds: [],
};

/**
 * Validates and normalizes guest contact inputs before triggering the anonymous
 * Crew Club benefit-detection lookup. Returns `null` until either a valid email
 * or a 9+ digit phone number is present.
 */
export function buildGuestBenefitsLookup(
  pilotEmail?: string,
  pilotPhone?: string
): GuestBenefitsLookupRequest | null {
  const email = (pilotEmail ?? '').trim().toLowerCase();
  const hasValidEmail = isValidEmail(email);
  const rawPhone = (pilotPhone ?? '').trim();
  const digits = rawPhone.replace(/\D/g, '');
  const hasValidPhone = digits.length >= MIN_PHONE_DIGITS;
  if (!hasValidEmail && !hasValidPhone) return null;

  return {
    key: `${hasValidEmail ? email : ''}|${hasValidPhone ? digits : ''}`,
    body: {
      ...(hasValidEmail ? { email } : {}),
      ...(hasValidPhone ? { phone: rawPhone } : {}),
    },
  };
}

function parseGuestBenefitsResponse(data: unknown): GuestLoyaltyBenefits {
  if (!data || typeof data !== 'object') return EMPTY_BENEFITS;
  const parsed = data as { hasBenefits?: unknown; benefitKinds?: unknown };
  if (parsed.hasBenefits !== true || !Array.isArray(parsed.benefitKinds)) return EMPTY_BENEFITS;
  const benefitKinds = parsed.benefitKinds.filter(
    (entry): entry is GuestLoyaltyBenefitKind =>
      typeof entry === 'string' && VALID_BENEFIT_KINDS.has(entry as GuestLoyaltyBenefitKind)
  );
  return benefitKinds.length > 0 ? { hasBenefits: true, benefitKinds } : EMPTY_BENEFITS;
}

/**
 * Debounced, privacy-preserving check for signed-out guests on `/book`: detects
 * whether entered contact details match existing Crew Club benefits (no PII or
 * balances returned) so the guest can sign in before checkout.
 */
export function useGuestLoyaltyBenefits(args: UseGuestLoyaltyBenefitsArgs): GuestLoyaltyBenefits {
  const { user } = useAuth();
  const active = args.enabled && !user;
  const lookup = active ? buildGuestBenefitsLookup(args.pilotEmail, args.pilotPhone) : null;
  const lookupKey = lookup?.key ?? '';
  const lookupEmail = lookup?.body.email;
  const lookupPhone = lookup?.body.phone;

  const [benefits, setBenefits] = useState<GuestLoyaltyBenefits>(EMPTY_BENEFITS);
  const lastFetchedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!active || !lookupKey) {
      lastFetchedKeyRef.current = '';
      setBenefits(EMPTY_BENEFITS);
      return;
    }
    if (lookupKey === lastFetchedKeyRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch('/api/loyalty/guest-benefits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...(lookupEmail ? { email: lookupEmail } : {}),
              ...(lookupPhone ? { phone: lookupPhone } : {}),
            }),
            cache: 'no-store',
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          lastFetchedKeyRef.current = lookupKey;
          if (!response.ok) {
            setBenefits(EMPTY_BENEFITS);
            return;
          }
          const data: unknown = await response.json().catch(() => null);
          if (!controller.signal.aborted) {
            setBenefits(parseGuestBenefitsResponse(data));
          }
        } catch {
          if (!controller.signal.aborted) {
            setBenefits(EMPTY_BENEFITS);
          }
        }
      })();
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [active, lookupKey, lookupEmail, lookupPhone]);

  return active ? benefits : EMPTY_BENEFITS;
}
