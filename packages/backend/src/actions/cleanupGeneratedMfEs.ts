import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

import { createTemplateAction } from '@backstage/plugin-scaffolder-node';

const DEFAULT_CLEANUP_SCRIPT =
  '/home/taylor/Projects/backstage/scripts/cleanup-generated-mfes.mjs';
const DEFAULT_DESTINATION_ROOT = '/home/taylor/Projects/generated-mfes';
const DEFAULT_LOCAL_CATALOG_REGISTRY =
  '/home/taylor/Projects/backstage/examples/generated-local-mfes.yaml';

export function cleanupGeneratedMfEsAction() {
  return createTemplateAction({
    id: 'xplor:mfe:cleanup-generated',
    description:
      'Removes generated local Xplor microfrontends and unregisters them from the local catalog registry',
    schema: {
      input: {
        name: z =>
          z
            .string({
              description:
                'Optional generated MFE name to remove. Leave blank to clean all generated MFEs.',
            })
            .optional(),
        destinationRoot: z =>
          z
            .string({
              description: 'Local directory where generated repos are created.',
            })
            .default(DEFAULT_DESTINATION_ROOT),
        localCatalogRegistryPath: z =>
          z
            .string({
              description:
                'Local Backstage catalog file where generated demo entities are registered.',
            })
            .default(DEFAULT_LOCAL_CATALOG_REGISTRY),
        cleanupScriptPath: z =>
          z
            .string({
              description: 'Local cleanup script to run.',
            })
            .default(DEFAULT_CLEANUP_SCRIPT),
        dryRun: z =>
          z
            .boolean({
              description: 'Report what would be removed without deleting files.',
            })
            .default(false),
      },
      output: {
        removedDirectories: z =>
          z.array(z.string(), {
            description: 'Generated MFE directories removed.',
          }),
        removedCatalogEntities: z =>
          z.array(z.string(), {
            description: 'Catalog entities removed from the local registry.',
          }),
      },
    },
    async handler(ctx) {
      const input = ctx.input as {
        name?: string;
        destinationRoot: string;
        localCatalogRegistryPath: string;
        cleanupScriptPath: string;
        dryRun: boolean;
      };

      const cleanupScriptPath = resolve(
        input.cleanupScriptPath ?? DEFAULT_CLEANUP_SCRIPT,
      );

      if (!existsSync(cleanupScriptPath)) {
        throw new Error(`Cleanup script does not exist: ${cleanupScriptPath}`);
      }

      const args = [
        cleanupScriptPath,
        '--destination-root',
        resolve(input.destinationRoot ?? DEFAULT_DESTINATION_ROOT),
        '--registry',
        resolve(input.localCatalogRegistryPath ?? DEFAULT_LOCAL_CATALOG_REGISTRY),
        '--json',
      ];

      if (input.name?.trim()) {
        args.push('--name', input.name.trim());
      }

      if (input.dryRun) {
        args.push('--dry-run');
      }

      const stdout = execFileSync(process.execPath, args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const result = JSON.parse(stdout) as {
        removedDirectories: string[];
        removedCatalogEntities: string[];
      };

      ctx.output('removedDirectories', result.removedDirectories);
      ctx.output('removedCatalogEntities', result.removedCatalogEntities);
      ctx.logger.info(
        `Removed ${result.removedDirectories.length} generated MFE directories and ${result.removedCatalogEntities.length} catalog entries`,
      );
    },
  });
}
