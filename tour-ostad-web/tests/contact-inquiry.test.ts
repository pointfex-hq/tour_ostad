import assert from 'node:assert/strict';
import test from 'node:test';
import { COLLECTIONS } from '../lib/db/collection-names';
import { coreCollectionDefinitions } from '../lib/db/core-schema';
import { contactInquirySchema } from '../lib/contact/contact-inquiry-validation';
import { buildOpenApiSpec } from '../lib/server/openapi';

const validInquiry = {
  name: 'Sakib Rahman',
  email: ' SAKIB@example.com ',
  topic: 'A tour question',
  mobile: '+880 1712-345678',
  message: 'Please share more about the upcoming tour.',
};

test('validates, normalizes, and rejects unsafe contact inquiry input', () => {
  const parsed = contactInquirySchema.parse(validInquiry);
  assert.equal(parsed.email, 'sakib@example.com');
  assert.equal(contactInquirySchema.safeParse({ ...validInquiry, topic: 'Choose a topic' }).success, false);
  assert.equal(contactInquirySchema.safeParse({ ...validInquiry, mobile: 'not a phone' }).success, false);
  assert.equal(contactInquirySchema.safeParse({ ...validInquiry, message: 'no' }).success, false);
  assert.equal(contactInquirySchema.safeParse({ ...validInquiry, unexpected: true }).success, false);
});

test('defines indexed Mongo storage and documents the public submission route', () => {
  const definition = coreCollectionDefinitions.find((item) => item.name === COLLECTIONS.contactInquiries);
  assert.ok(definition);
  assert.deepEqual(definition.indexes.map((item) => item.name), [
    'ix_contact_inquiries_status_created',
    'ix_contact_inquiries_email_created',
  ]);
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/contact']);
  assert.ok(paths['/admin/contact-inquiries']);
});
