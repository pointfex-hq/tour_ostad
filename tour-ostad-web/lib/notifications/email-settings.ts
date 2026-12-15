import type { Collection, Db, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import type { EncryptedEmailCredential } from './email-credentials';

export const EMAIL_SETTINGS_KEY = 'primary';

export type EmailSettingsDocument = {
  key: typeof EMAIL_SETTINGS_KEY;
  senderEmail: string;
  encryptedAppPassword: EncryptedEmailCredential;
  updatedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

function collection(db: Db): Collection<EmailSettingsDocument> {
  return db.collection<EmailSettingsDocument>(COLLECTIONS.emailSettings);
}

export function findEmailSettings(db: Db): Promise<EmailSettingsDocument | null> {
  return collection(db).findOne({ key: EMAIL_SETTINGS_KEY });
}

export async function saveEmailSettings(
  db: Db,
  input: {
    senderEmail: string;
    encryptedAppPassword: EncryptedEmailCredential;
    updatedBy: ObjectId;
    now?: Date;
  },
): Promise<void> {
  const now = input.now ?? new Date();
  await collection(db).updateOne(
    { key: EMAIL_SETTINGS_KEY },
    {
      $set: {
        senderEmail: input.senderEmail,
        encryptedAppPassword: input.encryptedAppPassword,
        updatedBy: input.updatedBy,
        updatedAt: now,
      },
      $setOnInsert: { key: EMAIL_SETTINGS_KEY, createdAt: now },
    },
    { upsert: true },
  );
}
