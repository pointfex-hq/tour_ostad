import type { Db, Document } from 'mongodb';
import { buildDemoSeedData } from './demo-data';

export type DemoSeedOptions = {
  environment: 'development' | 'test';
  now?: Date;
};

export type DemoSeedResult = {
  collections: Array<{
    name: string;
    documents: number;
    matched: number;
    upserted: number;
  }>;
  totalDocuments: number;
};

/**
 * Upserts deterministic demo records without deleting unrelated data.
 * The caller owns the MongoClient lifecycle and must install MO-01 first.
 */
export async function seedDemoData(db: Db, options: DemoSeedOptions): Promise<DemoSeedResult> {
  if (!['development', 'test'].includes(options.environment)) {
    throw new Error('Demo seed is restricted to development and test environments.');
  }

  const batches = buildDemoSeedData(options.now);
  const collections: DemoSeedResult['collections'] = [];

  for (const batch of batches) {
    const result = await db.collection<Document>(batch.collection).bulkWrite(
      batch.documents.map((document) => ({
        replaceOne: {
          filter: { _id: document._id },
          replacement: document,
          upsert: true,
        },
      })),
      { ordered: true },
    );

    collections.push({
      name: batch.collection,
      documents: batch.documents.length,
      matched: result.matchedCount,
      upserted: result.upsertedCount,
    });
  }

  return {
    collections,
    totalDocuments: collections.reduce((total, item) => total + item.documents, 0),
  };
}
