import { extendedBookings } from '@wix/bookings';
import { customTriggers } from '@wix/ecom/service-plugins';
import { auth } from '@wix/essentials';
import {
  contactMatchesIdentityKeys,
  israelSlotContext,
  servicePricingFor,
  verifyClaimToken,
  WIX_BOOKINGS_APP_ID,
  WIX_STORES_APP_ID,
} from '../../shared/birthday-claim.ts';

const BIRTHDAY_TRIGGER_ID = 'simdream-birthday-15';

async function hasValidBirthdayBooking(
  bookingIds: string[],
  claimFieldId: string,
  claimSecret: string
): Promise<boolean> {
  try {
    const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
    const result = await elevatedQuery({
      filter: {
        'booking._id': { $in: bookingIds },
      },
      cursorPaging: { limit: 20 },
    });

    for (const entry of result.extendedBookings ?? []) {
      const booking = entry.booking;
      const serviceId = booking?.bookedEntity?.slot?.serviceId;
      const spec = serviceId ? servicePricingFor(serviceId) : undefined;
      if (!spec || !spec.birthdayEligible || spec.birthdayPercent !== 15) continue;

      const slot = israelSlotContext(booking?.bookedEntity?.slot?.startDate);
      if (!slot) continue;

      const additionalFields = (booking?.additionalFields ?? []) as Array<{
        _id?: string;
        id?: string;
        value?: string | null;
      }>;
      const claimEntry = additionalFields.find(
        (field) => (field._id ?? field.id) === claimFieldId && field.value?.trim()
      );
      if (!claimEntry?.value) continue;

      const claim = await verifyClaimToken(claimEntry.value.trim(), claimSecret);
      if (
        !claim ||
        claim.promoKind !== 'birthday' ||
        claim.discountPercent !== 15 ||
        claim.serviceId !== serviceId ||
        claim.packageId !== spec.packageId ||
        claim.flightDate !== slot.flightDate
      ) {
        continue;
      }

      const contactMatched = await contactMatchesIdentityKeys(
        booking?.contactDetails,
        claim.identityKeys,
        claimSecret
      );
      if (contactMatched) {
        return true;
      }
    }
  } catch (err) {
    console.error('[birthday-discount-trigger] booking lookup failed', err instanceof Error ? err.message : String(err));
  }

  return false;
}

customTriggers.provideHandlers({
  listTriggers: async () => ({
    customTriggers: [
      {
        _id: BIRTHDAY_TRIGGER_ID,
        name: 'SimDream Birthday 15% (Valid Booking Claim)',
      },
    ],
  }),

  getEligibleTriggers: async ({ request }) => {
    const requestedTriggers = (request.triggers ?? []).filter(
      (trigger) => trigger.customTrigger?._id === BIRTHDAY_TRIGGER_ID
    );
    if (requestedTriggers.length === 0) {
      return { eligibleTriggers: [] };
    }

    const lineItems = request.lineItems ?? [];
    const hasStoresItem = lineItems.some((item) => item.catalogReference?.appId === WIX_STORES_APP_ID);
    if (!hasStoresItem) {
      return { eligibleTriggers: [] };
    }

    const bookingIds = lineItems
      .filter((item) => item.catalogReference?.appId === WIX_BOOKINGS_APP_ID)
      .map((item) => item.catalogReference?.catalogItemId?.trim())
      .filter((id): id is string => Boolean(id));
    if (bookingIds.length === 0) {
      return { eligibleTriggers: [] };
    }

    const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim();
    const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();
    if (!claimFieldId || !claimSecret) {
      return { eligibleTriggers: [] };
    }

    const eligible = await hasValidBirthdayBooking(bookingIds, claimFieldId, claimSecret);
    if (!eligible) {
      return { eligibleTriggers: [] };
    }

    return {
      eligibleTriggers: requestedTriggers.map((trigger) => ({
        customTriggerId: BIRTHDAY_TRIGGER_ID,
        identifier: trigger.identifier ?? null,
      })),
    };
  },
});
