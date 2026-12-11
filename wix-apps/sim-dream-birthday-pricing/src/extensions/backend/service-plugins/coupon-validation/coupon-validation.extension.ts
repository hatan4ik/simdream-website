import { extensions } from '@wix/custom-extensions';

export default extensions.ecomValidations({
  id: '7a9d4e21-8c3b-4f6a-9e12-3b5c7d9e0f41',
  name: 'birthday-coupon-validation',
  source: './extensions/backend/service-plugins/coupon-validation/coupon-validation.ts',
  validateInCart: true,
});
