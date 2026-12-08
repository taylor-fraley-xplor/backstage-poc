#!/usr/bin/env node

import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve, sep } from 'node:path';
import process from 'node:process';

const DEFAULT_DESTINATION_ROOT = '/home/taylor/Projects/generated-mfes';
const DEFAULT_LOCAL_CATALOG_REGISTRY =
  '/home/taylor/Projects/backstage/examples/generated-local-mfes.yaml';

function parseArgs(argv) {
  const args = {
    destinationRoot: DEFAULT_DESTINATION_ROOT,
    registryPath: DEFAULT_LOCAL_CATALOG_REGISTRY,
    dryRun: false,
    json: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${arg}`);
      }
      index += 1;
      return value;
    };

    if (arg === '--destination-root') {
      args.destinationRoot = next();
    } else if (arg === '--registry') {
      args.registryPath = next();
    } else if (arg === '--name') {
      args.name = next();
    } else if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--json') {
      args.json = true;
    } else if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`Usage: node scripts/cleanup-generated-mfes.mjs [options]

Options:
  --name <project>             Clean one generated MFE. Defaults to all.
  --destination-root <path>    Generated MFE root. Defaults to ${DEFAULT_DESTINATION_ROOT}
  --registry <path>            Local catalog registry. Defaults to ${DEFAULT_LOCAL_CATALOG_REGISTRY}
  --dry-run                    Report what would be removed without deleting anything.
  --json                       Print a JSON result for callers.
`);
}

function splitYamlDocuments(content) {
  return content
    .split(/^---\s*$/m)
    .map(document => document.trim())
    .filter(Boolean);
}

function entityNameFromDocument(document) {
  if (!/^kind:\s*Component\s*$/m.test(document)) {
    return undefined;
  }

  return document.match(/^metadata:\s*$[\s\S]*?^\s{2}name:\s*([^\n]+)\s*$/m)?.[1];
}

function namesFromRegistry(registryPath) {
  if (!existsSync(registryPath)) {
    return new Set();
  }

  return new Set(
    splitYamlDocuments(readFileSync(registryPath, 'utf8'))
      .map(entityNameFromDocument)
      .filter(Boolean),
  );
}

function namesFromGeneratedDirectories(destinationRoot) {
  if (!existsSync(destinationRoot)) {
    return new Set();
  }

  return new Set(
    readdirSync(destinationRoot).filter(name => {
      const projectPath = resolve(destinationRoot, name);
      return (
        statSync(projectPath).isDirectory() &&
        existsSync(resolve(projectPath, 'catalog-info.yaml'))
      );
    }),
  );
}

function validateProjectName(name) {
  if (!/^[a-z][a-z0-9-]*[a-z0-9]$/.test(name) && !/^[a-z]$/.test(name)) {
    throw new Error(`Invalid generated MFE name: ${name}`);
  }
}

function resolveInside(parent, child) {
  const parentPath = resolve(parent);
  const childPath = resolve(parentPath, child);

  if (childPath !== parentPath && !childPath.startsWith(`${parentPath}${sep}`)) {
    throw new Error(`Refusing to remove path outside ${parentPath}: ${childPath}`);
  }

  return childPath;
}

function updateRegistry(registryPath, namesToRemove, dryRun) {
  if (!existsSync(registryPath)) {
    return [];
  }

  const documents = splitYamlDocuments(readFileSync(registryPath, 'utf8'));
  const keptDocuments = [];
  const removedEntities = [];

  for (const document of documents) {
    const entityName = entityNameFromDocument(document);
    if (entityName && namesToRemove.has(entityName)) {
      removedEntities.push(`component:default/${entityName}`);
      continue;
    }

    keptDocuments.push(document);
  }

  if (!dryRun) {
    const nextContent =
      keptDocuments.length > 0 ? `${keptDocuments.join('\n---\n')}\n` : '';
    writeFileSync(registryPath, nextContent, 'utf8');
  }

  return removedEntities;
}

function cleanupGeneratedMfEs(options) {
  const destinationRoot = resolve(options.destinationRoot);
  const registryPath = resolve(options.registryPath);
  const registryNames = namesFromRegistry(registryPath);
  const directoryNames = namesFromGeneratedDirectories(destinationRoot);
  const namesToRemove = new Set(
    options.name ? [options.name] : [...registryNames, ...directoryNames],
  );

  for (const name of namesToRemove) {
    validateProjectName(name);
  }

  const removedDirectories = [];
  for (const name of namesToRemove) {
    const projectPath = resolveInside(destinationRoot, name);
    if (!existsSync(projectPath)) {
      continue;
    }

    removedDirectories.push(projectPath);
    if (!options.dryRun) {
      rmSync(projectPath, { recursive: true, force: true });
    }
  }

  const removedCatalogEntities = updateRegistry(
    registryPath,
    namesToRemove,
    options.dryRun,
  );

  return {
    destinationRoot,
    registryPath,
    removedDirectories,
    removedCatalogEntities,
    dryRun: options.dryRun,
  };
}

try {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const result = cleanupGeneratedMfEs(args);

  if (args.json) {
    console.log(JSON.stringify(result));
  } else if (args.dryRun) {
    console.log('Dry run complete. Nothing was removed.');
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      `Removed ${result.removedDirectories.length} generated MFE director${
        result.removedDirectories.length === 1 ? 'y' : 'ies'
      } and ${result.removedCatalogEntities.length} catalog entr${
        result.removedCatalogEntities.length === 1 ? 'y' : 'ies'
      }.`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
