import { createApp } from '@backstage/frontend-defaults';
import {
  CatalogIndexPage,
  CatalogTable,
  type CatalogTableColumnsFunc,
} from '@backstage/plugin-catalog';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import { navModule } from './modules/nav';
import { homeModule } from './modules/home';

const catalogColumnsWithoutTags: CatalogTableColumnsFunc = context =>
  CatalogTable.defaultColumnsFunc(context).filter(
    column => column.field !== 'entity.metadata.tags',
  );

const compactCatalogPlugin = catalogPlugin.withOverrides({
  extensions: [
    catalogPlugin.getExtension('page:catalog').override({
      params: {
        loader: async () => (
          <CatalogIndexPage columns={catalogColumnsWithoutTags} />
        ),
      },
    }),
  ],
});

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
  features: [compactCatalogPlugin, workflowsScaffolderPlugin, navModule, homeModule],
});
