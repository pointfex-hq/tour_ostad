import { MongoClient } from 'mongodb';
import { installCoreDatabaseSchema } from '../lib/db/install-core-schema';
import { seedDemoData } from '../lib/db/seeds/seed-demo-data';
import { getEnv } from '../lib/server/env';

async function run() {
  const mode = process.argv[2];
  const { mongodbUri, mongodbDatabase, nodeEnv } = getEnv();
  if (!mongodbUri) throw new Error('Set MONGODB_URI before running database tooling.');
  if (mode !== 'check' && mode !== 'migrate' && mode !== 'seed') {
    throw new Error('Expected check, migrate, or seed.');
  }
  if (mode === 'seed' && nodeEnv !== 'development' && nodeEnv !== 'test') {
    throw new Error('Demo data is only available in development or test.');
  }
  const client = new MongoClient(mongodbUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = client.db(mongodbDatabase);
    if (mode === 'check') {
      await db.command({ ping: 1 });
      console.log(`MongoDB connection OK: ${mongodbDatabase}`);
      return;
    }

    const schema = await installCoreDatabaseSchema(db);
    console.log(`Schema v${schema.schemaVersion}: ${schema.collections.length} collections.`);
    if (mode === 'seed' && (nodeEnv === 'development' || nodeEnv === 'test')) {
      const result = await seedDemoData(db, { environment: nodeEnv });
      console.log(`Seeded ${result.totalDocuments} demo records.`);
    }
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Database initialization failed.');
  process.exitCode = 1;
});
