import { pricingProvider } from '@wix/bookings/service-plugins';
import {
  applyPercentDiscount,
  calculateLoyaltyDiscountIls,
  contactMatchesIdentityKeys,
  israelSlotContext,
  servicePricingFor,
  verifyClaimToken,
} from '../../shared/birthday-claim.ts';

pricingProvider.provideHandlers({
  calculatePrice: async ({ request }) => {
    const booking = request.booking;
    const serviceId = booking?.bookedEntity?.slot?.serviceId;
    const spec = serviceId ? servicePricingFor(serviceId) : undefined;
    if (!spec) {
      throw new Error(`Unsupported SimDream service: ${serviceId ?? 'unknown'}`);
    }

    const slot = israelSlotContext(booking?.bookedEntity?.slot?.startDate);
    if (!slot) {
      throw new Error('Invalid booking startDate');
    }

    const bookingStatus = String((booking as { status?: string } | undefined)?.status ?? '').toUpperCase();
    if (spec.packageId === 'pkg-promo-45' && bookingStatus !== 'CONFIRMED' && !slot.isPromo45Window) {
      throw new Error('Daytime Special 45m is only available Sunday–Tuesday 10:00–18:00 Israel time');
    }

    const basePriceIls = slot.isPrimeTime && spec.primeTimePriceIls ? spec.primeTimePriceIls : spec.priceIls;
    const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim();
    const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();

    const additionalFields = (booking?.additionalFields ?? []) as Array<{
      _id?: string;
      id?: string;
      value?: string | null;
    }>;
    const claimEntry = claimFieldId
      ? additionalFields.find((f) => (f._id ?? f.id) === claimFieldId && f.value?.trim())
      : undefined;

    if (!claimEntry?.value) {
      return { calculatedPrice: basePriceIls };
    }

    if (!claimSecret) {
      throw new Error('Birthday claim secret is not configured');
    }

    const claim = await verifyClaimToken(claimEntry.value.trim(), claimSecret);
    if (
      !claim ||
      claim.serviceId !== serviceId ||
      claim.packageId !== spec.packageId ||
      claim.flightDate !== slot.flightDate
    ) {
      throw new Error('Invalid or expired promotion claim');
    }

    // Contact-bound verification: legacy unbound or mismatched contacts receive standard price.
    const contactMatched = await contactMatchesIdentityKeys(
      booking?.contactDetails,
      claim.identityKeys,
      claimSecret
    );
    if (!contactMatched) {
      return { calculatedPrice: basePriceIls };
    }

    if (claim.promoKind === 'loyalty') {
      const bookedAddOns = (
        (booking as { bookedAddOns?: Array<{ id?: string; _id?: string }> } | undefined)?.bookedAddOns ?? []
      )
        .map((addon) => (addon.id ?? addon._id ?? '').trim())
        .filter(Boolean);
      const discountIls = calculateLoyaltyDiscountIls({
        spec,
        basePriceIls,
        isOffPeak: slot.isOffPeak,
        claim,
        bookedAddOnIds: bookedAddOns,
      });
      return { calculatedPrice: Math.max(0, basePriceIls - discountIls) };
    }

    if (!spec.birthdayEligible || spec.birthdayPercent <= 0) {
      return { calculatedPrice: basePriceIls };
    }

    const effectivePercent = Math.min(claim.discountPercent, spec.birthdayPercent);
    return {
      calculatedPrice: applyPercentDiscount(basePriceIls, effectivePercent),
    };
  },
});
