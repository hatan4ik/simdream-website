import { extensions } from '@wix/custom-extensions';

export default extensions.event({
  id: 'b2e4f819-4a1d-4c7e-8b3a-6f9e2d1c5a80',
  name: 'order-payment-updated',
  source: './extensions/backend/events/order-payment-updated/order-payment-updated.ts',
});
