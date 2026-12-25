import { MongoClient } from 'mongodb';
import { deliverQueuedEmails } from '../lib/notifications/gmail-email-sender';
import { getEnv } from '../lib/server/env';

async function run() {
  const { mongodbUri, mongodbDatabase } = getEnv();
  if (!mongodbUri) throw new Error('Set MONGODB_URI before running email delivery.');

  const client = new MongoClient(mongodbUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const result = await deliverQueuedEmails(client.db(mongodbDatabase), 100);
    console.log(
      `Email queue: sent=${result.sent}, failed=${result.failed}, skipped=${result.skipped}.`,
    );
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Email queue processing failed.');
  process.exitCode = 1;
});
