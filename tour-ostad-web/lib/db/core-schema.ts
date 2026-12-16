import { bookingCollections } from './definitions/booking';
import { catalogCollections } from './definitions/catalog';
import { contentCollections } from './definitions/content';
import { financeCollections } from './definitions/finance';
import { identityCollections } from './definitions/identity';
import { operationsCollections } from './definitions/operations';
import { reportingCollections } from './definitions/reporting';

export const CORE_SCHEMA_VERSION = 10;

export const coreCollectionDefinitions = [
  ...identityCollections,
  ...catalogCollections,
  ...bookingCollections,
  ...financeCollections,
  ...operationsCollections,
  ...contentCollections,
  ...reportingCollections,
];

export function assertCoreSchemaIntegrity(): void {
  const collectionNames = new Set<string>();
  const indexNames = new Set<string>();

  for (const definition of coreCollectionDefinitions) {
    if (collectionNames.has(definition.name)) {
      throw new Error(`Duplicate collection definition: ${definition.name}`);
    }
    collectionNames.add(definition.name);

    if (!definition.validator.$jsonSchema) {
      throw new Error(`Missing $jsonSchema validator: ${definition.name}`);
    }

    for (const index of definition.indexes) {
      if (!index.name) {
        throw new Error(`Unnamed index in collection: ${definition.name}`);
      }
      const qualifiedName = `${definition.name}.${index.name}`;
      if (indexNames.has(qualifiedName)) {
        throw new Error(`Duplicate index definition: ${qualifiedName}`);
      }
      indexNames.add(qualifiedName);
    }
  }
}
