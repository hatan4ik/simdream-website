// @ts-check
import { defineWixConfig } from '@wix/cli/config';
import customExtensions from '@wix/custom-extensions/flow';
import zeroConfig from '@wix/cli-zero-config-flow';

const appId = 'fe55b263-4e32-49c4-8bcb-650cbf517c0c';

export default defineWixConfig({
  flows: [
    customExtensions({
      appId,
      projectId: 'sim-dream-birthday-pricing',
    }),
    zeroConfig({ appId }),
  ],
});
