import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { createTemplateAction } from '@backstage/plugin-scaffolder-node';

const DEFAULT_TEMPLATE_PATH = '/home/taylor/Projects/mfe-starter-kit/npx-create';
const DEFAULT_DESTINATION_ROOT = '/home/taylor/Projects/generated-mfes';
const DEFAULT_LOCAL_CATALOG_REGISTRY =
  '/home/taylor/Projects/backstage/examples/generated-local-mfes.yaml';
const TEMPLATE_NAME = 'mfe-starter-kit';
const RANCHER_STACK_PLACEHOLDER = 'mfe-rancher-stack';
const FILES_TO_RENAME = [
  'package.json',
  'angular.json',
  'azure-pipelines.yml',
  'rancher-compose.yml.tmpl',
];

function validateName(name: string): boolean {
  return /^[a-z][a-z0-9-]*[a-z0-9]$/.test(name) || /^[a-z]$/.test(name);
}

function catalogInfo(options: {
  name: string;
  description: string;
  owner: string;
  system: string;
  includeSettlementConfigurations: boolean;
}): string {
  const dependsOn = options.includeSettlementConfigurations
    ? `\n  dependsOn:\n    - resource:default/settlement-configurations`
    : '';

  return `apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: ${options.name}
  description: ${options.description}
  tags:
    - angular
    - native-federation
    - microfrontend
spec:
  type: microfrontend
  lifecycle: experimental
  owner: ${options.owner}
  system: ${options.system}${dependsOn}
`;
}

function appendToLocalCatalogRegistry(registryPath: string, entityYaml: string) {
  const existing = existsSync(registryPath) ? readFileSync(registryPath, 'utf8') : '';
  const entityName = entityYaml.match(/\n  name: ([^\n]+)/)?.[1];

  if (entityName && existing.includes(`\n  name: ${entityName}\n`)) {
    return;
  }

  const separator = existing.trim().length > 0 ? '\n---\n' : '';
  writeFileSync(registryPath, `${existing.trimEnd()}${separator}${entityYaml}`, 'utf8');
}

export function createXplorMfeLocalAction() {
  return createTemplateAction({
    id: 'xplor:mfe:create-local',
    description: 'Creates a local Xplor Angular microfrontend repo from mfe-starter-kit',
    schema: {
      input: {
        name: z =>
          z
            .string({
              description:
                'Lowercase project name using letters, numbers, and hyphens.',
            })
            .refine(validateName, {
              message:
                'Use lowercase letters, numbers, and hyphens. Do not start or end with a hyphen.',
            }),
        rancherStack: z =>
          z.string({
            description: 'Rancher stack name to write into template files.',
          }),
        description: z =>
          z
            .string({
              description: 'Catalog description for the generated microfrontend.',
            })
            .default('Xplor Angular microfrontend.'),
        owner: z =>
          z
            .string({
              description: 'Backstage owner entity ref.',
            })
            .default('group:xplor-pay'),
        system: z =>
          z
            .string({
              description: 'Backstage system name for the generated component.',
            })
            .default('merchant-portal'),
        destinationRoot: z =>
          z
            .string({
              description: 'Local directory where generated repos are created.',
            })
            .default(DEFAULT_DESTINATION_ROOT),
        templatePath: z =>
          z
            .string({
              description: 'Local path to the starter kit template worktree.',
            })
            .default(DEFAULT_TEMPLATE_PATH),
        localCatalogRegistryPath: z =>
          z
            .string({
              description:
                'Local Backstage catalog file where generated demo entities are registered.',
            })
            .default(DEFAULT_LOCAL_CATALOG_REGISTRY),
        includeSettlementConfigurations: z =>
          z
            .boolean({
              description:
                'Add a catalog dependency on SettlementConfigurations.',
            })
            .default(true),
      },
      output: {
        projectPath: z =>
          z.string({
            description: 'Absolute path to the generated local repo.',
          }),
        catalogInfoPath: z =>
          z.string({
            description: 'Absolute path to the generated catalog-info.yaml.',
          }),
        entityRef: z =>
          z.string({
            description: 'Catalog entity ref written to catalog-info.yaml.',
          }),
      },
    },
    async handler(ctx) {
      const input = ctx.input as {
        name: string;
        rancherStack: string;
        description: string;
        owner: string;
        system: string;
        destinationRoot: string;
        templatePath: string;
        localCatalogRegistryPath: string;
        includeSettlementConfigurations: boolean;
      };

      const templatePath = resolve(input.templatePath);
      const destinationRoot = resolve(input.destinationRoot);
      const projectPath = resolve(destinationRoot, input.name);
      const owner = input.owner ?? 'group:xplor-pay';
      const system = input.system ?? 'merchant-portal';
      const description = input.description ?? 'Xplor Angular microfrontend.';
      const includeSettlementConfigurations =
        input.includeSettlementConfigurations ?? true;

      if (!existsSync(templatePath)) {
        throw new Error(`Template path does not exist: ${templatePath}`);
      }

      if (existsSync(projectPath)) {
        throw new Error(`Project path already exists: ${projectPath}`);
      }

      mkdirSync(destinationRoot, { recursive: true });
      ctx.logger.info(`Copying ${templatePath} to ${projectPath}`);

      cpSync(templatePath, projectPath, {
        recursive: true,
        filter: source => {
          const pathParts = relative(templatePath, source).split(sep);
          return !pathParts.includes('.git') && !pathParts.includes('node_modules');
        },
      });

      rmSync(join(projectPath, '.git'), { recursive: true, force: true });

      const agentsFile = join(projectPath, 'AGENTS.md');
      if (existsSync(agentsFile)) {
        unlinkSync(agentsFile);
      }

      for (const file of FILES_TO_RENAME) {
        const filePath = join(projectPath, file);
        if (!existsSync(filePath)) {
          continue;
        }

        const original = readFileSync(filePath, 'utf8');
        const updated = original
          .replaceAll(TEMPLATE_NAME, input.name)
          .replaceAll(RANCHER_STACK_PLACEHOLDER, input.rancherStack);
        writeFileSync(filePath, updated, 'utf8');
      }

      const generatedCatalogInfo = catalogInfo({
        name: input.name,
        description,
        owner,
        system,
        includeSettlementConfigurations,
      });

      writeFileSync(join(projectPath, 'catalog-info.yaml'), generatedCatalogInfo, 'utf8');
      appendToLocalCatalogRegistry(
        input.localCatalogRegistryPath ?? DEFAULT_LOCAL_CATALOG_REGISTRY,
        generatedCatalogInfo,
      );

      execFileSync('git', ['init'], { cwd: projectPath, stdio: 'pipe' });
      execFileSync('git', ['add', '.'], { cwd: projectPath, stdio: 'pipe' });
      execFileSync('git', ['commit', '-m', 'Initial Xplor MFE scaffold'], {
        cwd: projectPath,
        stdio: 'pipe',
      });

      const entityRef = `component:default/${input.name}`;
      ctx.output('projectPath', projectPath);
      ctx.output('catalogInfoPath', join(projectPath, 'catalog-info.yaml'));
      ctx.output('entityRef', entityRef);
      ctx.logger.info(`Created ${entityRef} at ${projectPath}`);
    },
  });
}
