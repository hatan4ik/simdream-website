import type { ReactNode } from 'react';
import { BirthdayDiscountLine } from './BirthdayCheckoutParts';
import { BirthdayField } from './BirthdayField';
import { ConsentBlock } from './ConsentBlock';
import { GuestLoyaltyBenefitsBanner } from './GuestLoyaltyBenefitsBanner';
import { LoyaltyDiscountLine, LoyaltyRedeemToggle } from './LoyaltyRedeemToggle';
import type { BookingExtras } from './hooks';

export interface BookingExtraSlots {
  /** The mandatory birthday field, for the pilot form column. */
  extraFields: ReactNode;
  /** The mandatory checkout confirmation, directly above the submit button. */
  agreements: ReactNode;
  /** The birthday discount row of the order summary. */
  extraDiscountLines: ReactNode;
}

/**
 * The checkout extras as ready-made nodes for the seams of `PilotManifestStep` (guided steps) and
 * `AmazonFlightStorefront` (Express Shop). One definition, so both views carry exactly the same field,
 * confirmations and discount row.
 */
export function bookingExtraSlots(extras: BookingExtras, variant: 'wizard' | 'storefront'): BookingExtraSlots {
  return {
    extraFields: (
      <>
        <BirthdayField birthday={extras.birthday} variant={variant} />
        <LoyaltyRedeemToggle loyalty={extras.loyalty} />
        <GuestLoyaltyBenefitsBanner guestBenefits={extras.guestBenefits} />
      </>
    ),
    agreements: <ConsentBlock consent={extras.consent} showOptionalMediaRelease />,
    extraDiscountLines: (
      <>
        <BirthdayDiscountLine
          discountIls={extras.birthday.discountIls}
          discountPercent={extras.birthday.state.applied ? extras.birthday.state.percent : undefined}
          reserveSpace={variant === 'storefront' && extras.birthday.discountPossible}
        />
        <LoyaltyDiscountLine discountIls={extras.loyalty?.discountIls ?? 0} />
      </>
    ),
  };
}
