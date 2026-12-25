import type { Collection, Db, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import {
  DEFAULT_COMPANY_SETTINGS,
  type CompanySettings,
} from './company-settings-shared';

export const COMPANY_SETTINGS_KEY = 'primary';

type CompanySettingsDocument = Omit<CompanySettings, 'brandLogoUrl' | 'brandName'> & {
  brandLogoUrl?: string | null;
  brandName?: string | null;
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
  const {
    companyName,
    brandName,
    brandLogoUrl,
    supportEmail,
    supportPhone,
    holdDurationMinutes,
    currency,
    timezone,
  } = saved;
  return {
    companyName,
    brandName: typeof brandName === 'string' ? brandName : DEFAULT_COMPANY_SETTINGS.brandName,
    brandLogoUrl: typeof brandLogoUrl === 'string' ? brandLogoUrl : '',
    supportEmail,
    supportPhone,
    holdDurationMinutes,
    currency,
    timezone,
  };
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

export async function saveCompanyBranding(
  db: Db,
  branding: Partial<Pick<CompanySettings, 'brandName' | 'brandLogoUrl'>>,
  updatedBy: ObjectId,
  now = new Date(),
): Promise<void> {
  await collection(db).updateOne(
    { key: COMPANY_SETTINGS_KEY },
    {
      $set: { ...branding, updatedBy, updatedAt: now },
      $setOnInsert: {
        key: COMPANY_SETTINGS_KEY,
        companyName: DEFAULT_COMPANY_SETTINGS.companyName,
        ...(branding.brandName === undefined
          ? { brandName: DEFAULT_COMPANY_SETTINGS.brandName }
          : {}),
        ...(branding.brandLogoUrl === undefined
          ? { brandLogoUrl: DEFAULT_COMPANY_SETTINGS.brandLogoUrl }
          : {}),
        supportEmail: DEFAULT_COMPANY_SETTINGS.supportEmail,
        supportPhone: DEFAULT_COMPANY_SETTINGS.supportPhone,
        holdDurationMinutes: DEFAULT_COMPANY_SETTINGS.holdDurationMinutes,
        currency: DEFAULT_COMPANY_SETTINGS.currency,
        timezone: DEFAULT_COMPANY_SETTINGS.timezone,
        createdAt: now,
      },
    },
    { upsert: true },
  );
}
