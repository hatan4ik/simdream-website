/** Why the booking cannot be submitted yet. The caller maps each blocker to a localized message. */
export type BookingBlocker =
  | { kind: 'select-slot' }
  | { kind: 'fill-fields' }
  | { kind: 'wix-authority-required' }
  /** Raised by `extraValidation`: a localized message from a feature module (consent, birthday...). */
  | { kind: 'extra'; message: string };

export interface BookingBlockerInputs {
  hasAvailableSlot: boolean;
  isWixSubscriptionRedemption: boolean;
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  requiresUnsupportedLocalCheckout: boolean;
  /** Returns a localized error message while a feature's own requirement is unmet, else null. */
  extraValidation?: () => string | null;
}

/** The first thing that stops a booking submission, in the order the visitor must fix it. */
export function findBookingBlocker(inputs: BookingBlockerInputs): BookingBlocker | null {
  if (!inputs.hasAvailableSlot) return { kind: 'select-slot' };
  if (
    !inputs.isWixSubscriptionRedemption &&
    (!inputs.pilotName || !inputs.pilotEmail || !inputs.pilotPhone)
  ) {
    return { kind: 'fill-fields' };
  }
  const extraMessage = inputs.extraValidation?.() ?? null;
  if (extraMessage) return { kind: 'extra', message: extraMessage };
  if (inputs.requiresUnsupportedLocalCheckout) return { kind: 'wix-authority-required' };
  return null;
}
