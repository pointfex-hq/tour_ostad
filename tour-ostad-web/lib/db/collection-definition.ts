import type { Document, IndexDescription } from 'mongodb';

export type CollectionDefinition = {
  name: string;
  validator: Document;
  indexes: IndexDescription[];
};

export function defineCollection(
  name: string,
  properties: Document,
  required: string[],
  indexes: IndexDescription[],
): CollectionDefinition {
  return {
    name,
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required,
        properties,
      },
    },
    indexes,
  };
}
