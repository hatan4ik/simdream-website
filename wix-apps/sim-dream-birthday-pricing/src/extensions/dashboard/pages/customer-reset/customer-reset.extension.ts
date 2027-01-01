import { extensions } from '@wix/custom-extensions';

export default extensions.dashboardPage({
  id: 'c7a3e910-4b28-4f6a-9d1e-2a8c5f0b7314', // gitleaks:allow public Wix dashboard page extension UUID
  title: 'Customer Reset',
  routePath: 'customer-reset',
  component: './extensions/dashboard/pages/customer-reset/customer-reset.tsx',
  priority: 50,
  metaData: {
    searchable: true,
    title: 'Customer Reset',
    description: 'Inspect and reset customer loyalty points, coupons, gift cards, and flights by email or phone.',
  },
});
