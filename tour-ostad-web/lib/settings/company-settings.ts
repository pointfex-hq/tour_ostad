import type { Collection, Db, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import {
  DEFAULT_COMPANY_SETTINGS,
  type CompanySettings,
} from './company-settings-shared';

export const COMPANY_SETTINGS_KEY = 'primary';

type CompanySettingsDocument = CompanySettings & {
  key: typeof COMPANY_SETTINGS_KEY;
  updatedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

function collection(db: Db): Collection<CompanySettingsDocument> {
  return db.collection<CompanySettingsDocument>(COLLECTIONS.companySettings);
}

export async function findCompanySettings(db: Db): Promise<CompanySettings> {
  const saved = await collection(db).findOne({ key: COMPANY_SETTINGS_KEY });
  if (!saved) return { ...DEFAULT_COMPANY_SETTINGS };
  const { companyName, supportEmail, supportPhone, holdDurationMinutes, currency, timezone } = saved;
  return { companyName, supportEmail, supportPhone, holdDurationMinutes, currency, timezone };
}

export async function saveCompanySettings(
  db: Db,
  input: CompanySettings,
  updatedBy: ObjectId,
  now = new Date(),
): Promise<void> {
  await collection(db).updateOne(
    { key: COMPANY_SETTINGS_KEY },
    {
      $set: { ...input, updatedBy, updatedAt: now },
      $setOnInsert: { key: COMPANY_SETTINGS_KEY, createdAt: now },
    },
    { upsert: true },
  );
}
