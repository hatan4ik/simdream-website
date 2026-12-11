import { app } from '@wix/custom-extensions';
import myPage from './extensions/dashboard/pages/my-page/my-page.extension.ts';
import birthdayPricing from './extensions/backend/service-plugins/birthday-pricing/birthday-pricing.extension.ts';
import birthdayDiscountTrigger from './extensions/backend/service-plugins/birthday-discount-trigger/birthday-discount-trigger.extension.ts';
import couponValidation from './extensions/backend/service-plugins/coupon-validation/coupon-validation.extension.ts';
import orderPaymentUpdated from './extensions/backend/events/order-payment-updated/order-payment-updated.extension.ts';
import orderApproved from './extensions/backend/events/order-approved/order-approved.extension.ts';
import orderCanceled from './extensions/backend/events/order-canceled/order-canceled.extension.ts';

export default app()
  .use(myPage)
  .use(birthdayPricing)
  .use(birthdayDiscountTrigger)
  .use(couponValidation)
  .use(orderPaymentUpdated)
  .use(orderApproved)
  .use(orderCanceled);
