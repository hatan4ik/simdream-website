import { extensions } from '@wix/custom-extensions';

export default extensions.dashboardPage({
  id: '8b4317d2-5e1d-4054-abe1-edd7a3d4a91b',
  title: 'My Page',
  routePath: '',
  component: './extensions/dashboard/pages/my-page/my-page.tsx',
  fullPage: false,
  metaData: {
    searchable: true,
    description: 'Manage My Page in your dashboard.',
  },
});
