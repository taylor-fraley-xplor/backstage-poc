import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import { navModule } from './modules/nav';
import { homeModule } from './modules/home';

const workflowsScaffolderPlugin = scaffolderPlugin.withOverrides({
  title: 'Workflows',
  extensions: [
    scaffolderPlugin.getExtension('page:scaffolder').override({
      params: {
        title: 'Workflows',
      },
    }),
  ],
});

export default createApp({
  features: [catalogPlugin, workflowsScaffolderPlugin, navModule, homeModule],
});
