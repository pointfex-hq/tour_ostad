import { MongoClient, type Db } from 'mongodb';
import { ApiError } from '../server/api-envelope';
import { getEnv } from '../server/env';

type MongoState = {
  uri: string;
  client: MongoClient;
  connection: Promise<MongoClient>;
};

const globalMongo = globalThis as typeof globalThis & {
  __tourOstadMongo?: MongoState;
};

/**
 * Lazily opens one process-level MongoClient connection for Route Handlers.
 * RH-02 may extend this adapter without changing MO repositories/services.
 */
export async function getDatabase(): Promise<Db> {
  const env = getEnv();
  if (!env.mongodbUri) {
    throw new ApiError('SERVICE_ERROR', 'The database is not configured.');
  }

  if (!globalMongo.__tourOstadMongo || globalMongo.__tourOstadMongo.uri !== env.mongodbUri) {
    const client = new MongoClient(env.mongodbUri, {
      appName: `${env.appName}/${env.appVersion}`,
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
    });
    const connection = client.connect().catch(async (error: unknown) => {
      if (globalMongo.__tourOstadMongo?.client === client) {
        delete globalMongo.__tourOstadMongo;
      }
      try {
        await client.close();
      } catch (closeError) {
        console.error('Failed to close MongoDB client after a connection failure.', closeError);
      }
      throw error;
    });
    globalMongo.__tourOstadMongo = {
      uri: env.mongodbUri,
      client,
      connection,
    };
  }

  const client = await globalMongo.__tourOstadMongo.connection;
  return client.db(env.mongodbDatabase);
}

export async function closeDatabaseForTests(): Promise<void> {
  if (!globalMongo.__tourOstadMongo) return;
  await globalMongo.__tourOstadMongo.client.close();
  delete globalMongo.__tourOstadMongo;
}
