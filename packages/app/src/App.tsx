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

const compactCatalogColumns: CatalogTableColumnsFunc = context =>
  CatalogTable.defaultColumnsFunc(context)
    .filter(column => column.field !== 'entity.metadata.tags')
    .map(column => {
      if (column.field === 'entity.spec.lifecycle') {
        return {
          ...column,
          width: '8rem',
          cellStyle: {
            ...column.cellStyle,
            maxWidth: '8rem',
            whiteSpace: 'nowrap',
          },
        };
      }

      if (column.field === 'entity.metadata.description') {
        return {
          ...column,
          width: '40%',
          cellStyle: {
            ...column.cellStyle,
            minWidth: '20rem',
          },
        };
      }

      return column;
    });

const compactCatalogPlugin = catalogPlugin.withOverrides({
  extensions: [
    catalogPlugin.getExtension('page:catalog').override({
      params: {
        loader: async () => <CatalogIndexPage columns={compactCatalogColumns} />,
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
