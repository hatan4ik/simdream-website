import { extensions } from '@wix/custom-extensions';

export default extensions.event({
  id: 'e5a7b032-6c3f-4e9a-ad5c-8b1a4f3e7c02',
  name: 'order-canceled',
  source: './extensions/backend/events/order-canceled/order-canceled.ts',
});
