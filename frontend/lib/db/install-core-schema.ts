import type { Db } from 'mongodb';
import { assertCoreSchemaIntegrity, CORE_SCHEMA_VERSION, coreCollectionDefinitions } from './core-schema';

export type InstalledCollection = {
  name: string;
  action: 'created' | 'updated';
  indexes: string[];
};

export type SchemaInstallationResult = {
  schemaVersion: number;
  collections: InstalledCollection[];
};

/**
 * Installs or updates the MO-01 collection validators and indexes.
 *
 * The caller owns the MongoClient lifecycle (RH-02). This function is
 * intentionally idempotent and never drops collections or indexes.
 */
export async function installCoreDatabaseSchema(db: Db): Promise<SchemaInstallationResult> {
  assertCoreSchemaIntegrity();

  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((collection) => collection.name),
  );
  const collections: InstalledCollection[] = [];

  for (const definition of coreCollectionDefinitions) {
    let action: InstalledCollection['action'];

    if (existing.has(definition.name)) {
      await db.command({
        collMod: definition.name,
        validator: definition.validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
      action = 'updated';
    } else {
      await db.createCollection(definition.name, {
        validator: definition.validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
      action = 'created';
    }

    const indexes = await db.collection(definition.name).createIndexes(definition.indexes);
    collections.push({ name: definition.name, action, indexes });
  }

  return { schemaVersion: CORE_SCHEMA_VERSION, collections };
}
