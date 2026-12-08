import { createBackendModule } from '@backstage/backend-plugin-api';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';

import { cleanupGeneratedMfEsAction } from './actions/cleanupGeneratedMfEs';
import { createXplorMfeLocalAction } from './actions/createXplorMfeLocal';

export const xplorScaffolderModule = createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'xplor-mfe-actions',
  register({ registerInit }) {
    registerInit({
      deps: {
        scaffolderActions: scaffolderActionsExtensionPoint,
      },
      async init({ scaffolderActions }) {
        scaffolderActions.addActions(
          createXplorMfeLocalAction(),
          cleanupGeneratedMfEsAction(),
        );
      },
    });
  },
});
