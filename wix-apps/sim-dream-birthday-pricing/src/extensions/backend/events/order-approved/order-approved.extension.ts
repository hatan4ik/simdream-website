import { extensions } from '@wix/custom-extensions';

export default extensions.event({
  id: 'd4f6a921-5b2e-4d8f-9c4b-7a0f3e2d6b91',
  name: 'order-approved',
  source: './extensions/backend/events/order-approved/order-approved.ts',
});
