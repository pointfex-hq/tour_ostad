import assert from 'node:assert/strict';
import test from 'node:test';
import { ObjectId, type Document } from 'mongodb';
import { COLLECTIONS } from '../lib/db/collection-names';
import {
  DEFAULT_COMPANY_SETTINGS,
  resolveHoldDurationMinutes,
} from '../lib/settings/company-settings-shared';
import {
  findCompanySettings,
  saveCompanyBranding,
  saveCompanySettings,
} from '../lib/settings/company-settings';
import { companySettingsSchema } from '../lib/settings/company-settings-validation';
import { buildOpenApiSpec } from '../lib/server/openapi';

test('validates company defaults and supported booking settings', () => {
  assert.equal(companySettingsSchema.safeParse(DEFAULT_COMPANY_SETTINGS).success, true);
  assert.equal(DEFAULT_COMPANY_SETTINGS.brandName, 'Tour Ostad');
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    brandName: 'Ostad Adventures',
  }).success, true);
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    brandName: '   ',
  }).success, false);
  assert.equal(DEFAULT_COMPANY_SETTINGS.brandLogoUrl, '');
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    brandLogoUrl: 'https://res.cloudinary.com/tour-ostad/image/upload/v123/tour-ostad/logo.png',
  }).success, true);
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    brandLogoUrl: 'https://example.com/logo.png',
  }).success, false);
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    supportEmail: 'not-an-email',
  }).success, false);
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    holdDurationMinutes: 4,
  }).success, false);
  assert.equal(companySettingsSchema.safeParse({
    ...DEFAULT_COMPANY_SETTINGS,
    currency: 'USD',
  }).success, false);
});

test('loads defaults until settings are saved, then reads the database record', async () => {
  let record: Document | null = null;
  const fakeDb = {
    collection: (name: string) => {
      assert.equal(name, COLLECTIONS.companySettings);
      return {
        findOne: async () => record,
        updateOne: async (_filter: Document, update: Document, options: Document) => {
          assert.equal(options.upsert, true);
          record = {
            ...(record ?? update.$setOnInsert),
            ...update.$set,
          };
          return { upsertedCount: 1 };
        },
      };
    },
  };
  const db = fakeDb as never;

  assert.deepEqual(await findCompanySettings(db), DEFAULT_COMPANY_SETTINGS);

  const updated = {
    ...DEFAULT_COMPANY_SETTINGS,
    companyName: 'Tour Ostad Travel',
    holdDurationMinutes: 25,
  };
  await saveCompanySettings(db, updated, new ObjectId('000000000000000000000001'));

  assert.deepEqual(await findCompanySettings(db), updated);
  await saveCompanyBranding(db, { brandName: 'Ostad Adventures' }, new ObjectId('000000000000000000000001'));
  assert.equal((await findCompanySettings(db)).brandName, 'Ostad Adventures');
  const logo = 'https://res.cloudinary.com/tour-ostad/image/upload/v123/tour-ostad/logo.png';
  await saveCompanyBranding(db, { brandLogoUrl: logo }, new ObjectId('000000000000000000000001'));
  assert.equal((await findCompanySettings(db)).brandLogoUrl, logo);
  assert.equal((await findCompanySettings(db)).brandName, 'Ostad Adventures');

  record = null;
  await saveCompanyBranding(db, { brandLogoUrl: logo }, new ObjectId('000000000000000000000001'));
  assert.deepEqual(await findCompanySettings(db), {
    ...DEFAULT_COMPANY_SETTINGS,
    brandLogoUrl: logo,
  });

  record = null;
  await saveCompanyBranding(db, { brandName: 'Ostad Adventures' }, new ObjectId('000000000000000000000001'));
  assert.deepEqual(await findCompanySettings(db), {
    ...DEFAULT_COMPANY_SETTINGS,
    brandName: 'Ostad Adventures',
  });
});

test('uses the configured seat hold duration and rejects corrupt saved values', () => {
  assert.equal(resolveHoldDurationMinutes(undefined), 15);
  assert.equal(resolveHoldDurationMinutes(30), 30);
  assert.throws(() => resolveHoldDurationMinutes(61), /invalid/i);
});

test('documents Admin settings writes and the public company contact endpoint', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/admin/settings/company']);
  assert.ok(paths['/admin/settings/branding']);
  assert.ok(paths['/me/change-email']);
  assert.ok(paths['/me/change-email/verify']);
  const verifyEmailChange = paths['/me/change-email/verify'] as {
    post?: {
      requestBody?: {
        content?: Record<string, { schema?: { required?: string[] } }>;
      };
    };
  };
  assert.deepEqual(
    verifyEmailChange.post?.requestBody?.content?.['application/json']?.schema?.required,
    ['email', 'code', 'currentPassword'],
  );
  assert.ok(paths['/admin/settings/sslcommerz']);
  const publicContact = paths['/company/contact'] as {
    get?: {
      operationId?: string;
      responses?: Record<string, {
        content?: Record<string, {
          schema?: {
            properties?: {
              data?: { properties?: Record<string, unknown> };
            };
          };
        }>;
      }>;
    };
  };
  assert.equal(publicContact.get?.operationId, 'getPublicCompanyContact');
  assert.ok(
    publicContact.get?.responses?.['200']?.content?.['application/json']
      ?.schema?.properties?.data?.properties?.brandName,
  );
  const branding = paths['/admin/settings/branding'] as {
    put?: {
      requestBody?: {
        content?: Record<string, {
          schema?: {
            required?: string[];
            properties?: Record<string, unknown>;
            anyOf?: Array<{ required?: string[] }>;
          };
        }>;
      };
    };
  };
  const brandingSchema = branding.put?.requestBody?.content?.['application/json']?.schema;
  assert.ok(brandingSchema?.required?.includes('currentPassword'));
  assert.ok(brandingSchema?.properties?.brandName);
  assert.ok(brandingSchema?.anyOf?.some((choice) => choice.required?.includes('brandName')));
  for (const path of [
    '/admin/settings/company',
    '/admin/settings/sslcommerz',
    '/admin/settings/email',
    '/admin/settings/workspace-keys',
  ]) {
    const operation = (paths[path] as {
      put?: {
        requestBody?: {
          content?: Record<string, { schema?: { required?: string[] } }>;
        };
      };
    }).put;
    assert.ok(
      operation?.requestBody?.content?.['application/json']?.schema?.required?.includes('currentPassword'),
      `${path} must document currentPassword as required`,
    );
  }
});
