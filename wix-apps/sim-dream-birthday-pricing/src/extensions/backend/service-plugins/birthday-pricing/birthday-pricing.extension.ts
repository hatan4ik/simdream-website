import { extensions } from '@wix/custom-extensions'

export default extensions.bookingsPricingProvider({
  id: '2c11d940-ca17-4753-a133-d48244176fbf',
  name: 'birthday-pricing',
  source: './extensions/backend/service-plugins/birthday-pricing/birthday-pricing.ts',
  pricingProviderName: 'birthday-pricing',
});
