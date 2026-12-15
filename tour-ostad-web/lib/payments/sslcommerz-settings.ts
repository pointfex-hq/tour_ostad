import type { Db, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import type { EncryptedPaymentCredential } from './sslcommerz-credentials';

export const PAYMENT_GATEWAY_SETTINGS_KEY = 'primary';

export type SslCommerzSettingsRecord = {
  key: typeof PAYMENT_GATEWAY_SETTINGS_KEY;
  enabled: boolean;
  mode: 'Sandbox' | 'Live';
  storeId: string;
  encryptedStorePassword: EncryptedPaymentCredential;
  updatedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export async function findSslCommerzSettings(db: Db): Promise<SslCommerzSettingsRecord | null> {
  return db.collection<SslCommerzSettingsRecord>(COLLECTIONS.paymentGatewaySettings).findOne({
    key: PAYMENT_GATEWAY_SETTINGS_KEY,
  });
}

export async function saveSslCommerzSettings(
  db: Db,
  input: Omit<SslCommerzSettingsRecord, 'key' | 'createdAt' | 'updatedAt'>,
  now = new Date(),
): Promise<void> {
  await db.collection(COLLECTIONS.paymentGatewaySettings).updateOne(
    { key: PAYMENT_GATEWAY_SETTINGS_KEY },
    {
      $set: { ...input, updatedAt: now },
      $setOnInsert: { key: PAYMENT_GATEWAY_SETTINGS_KEY, createdAt: now },
    },
    { upsert: true },
  );
}

export function toPublicSslCommerzSettings(settings: SslCommerzSettingsRecord | null) {
  return {
    configured: Boolean(settings),
    enabled: settings?.enabled ?? false,
    mode: settings?.mode ?? 'Sandbox',
    storeId: settings?.storeId ?? '',
    updatedAt: settings?.updatedAt ?? null,
  };
}
