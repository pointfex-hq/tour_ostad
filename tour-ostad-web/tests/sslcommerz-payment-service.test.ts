import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import { verifyAndRecordSslCommerzPayment } from '../lib/payments/sslcommerz-payment-service';
import { encryptPaymentCredential, parsePaymentCredentialEncryptionKey } from '../lib/payments/sslcommerz-credentials';
import { resetEnvCache } from '../lib/server/env';

const HEX = 'ab'.repeat(32); // 32-byte key for PAYMENT_CREDENTIAL_ENCRYPTION_KEY
const bookingId = new ObjectId('000000000000000000000001');
const paymentId = new ObjectId('000000000000000000000002');
const packageId = new ObjectId('000000000000000000000003');
const departureId = new ObjectId('000000000000000000000004');
const tranId = 'TO0123456789ABCDEF0123';
const valId = 'VALIDATION1234567890';

function matches(doc: Document, filter: Document): boolean {
  for (const [key, cond] of Object.entries(filter)) {
    if (key.startsWith('$')) continue; // $expr and other top-level operators
    const value = key.includes('.') ? key.split('.').reduce((acc, part) => acc?.[part], doc) : doc[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof ObjectId) && !(cond instanceof Date)) {
      if ('$in' in cond && !(cond.$in as unknown[]).includes(value)) return false;
      if ('$ne' in cond && cond.$ne === value) return false;
      if ('$gt' in cond && !(value > cond.$gt)) return false;
      continue;
    }
    const same = value instanceof ObjectId && cond instanceof ObjectId ? value.equals(cond) : value === cond;
    if (!same) return false;
  }
  return true;
}

function fakeDb(rows: Record<string, Document[]>) {
  const audits: Document[] = [];
  const stores: Record<string, Document[]> = { ...rows, [C.auditEvents]: audits };
  const collection = (name: string) => ({
    findOne: async (filter: Document) => (stores[name] ?? []).find((doc) => matches(doc, filter)) ?? null,
    find: (filter: Document) => ({
      sort: () => ({ limit: () => ({ toArray: async () => (stores[name] ?? []).filter((d) => matches(d, filter)) }) }),
    }),
    updateOne: async (filter: Document, update: Document) => {
      const doc = (stores[name] ?? []).find((d) => matches(d, filter));
      if (!doc) return { modifiedCount: 0, matchedCount: 0 };
      if (update.$set) Object.assign(doc, update.$set);
      if (update.$push) for (const [k, v] of Object.entries(update.$push)) (doc[k] ??= []).push(v);
      return { modifiedCount: 1, matchedCount: 1 };
    },
    insertOne: async (doc: Document) => {
      (stores[name] ??= []).push(doc);
      return { insertedId: doc._id ?? new ObjectId() };
    },
    countDocuments: async (filter: Document) => (stores[name] ?? []).filter((d) => matches(d, filter)).length,
  });
  return {
    collection,
    auditEvents: audits,
    client: { startSession: () => ({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} }) },
  } as unknown as Db & { auditEvents: Document[] };
}

function providerResponse(overrides: Record<string, unknown> = {}) {
  return {
    status: 'VALID',
    tran_id: tranId,
    val_id: valId,
    store_id: 'sandbox-store',
    amount: '12000.00',
    currency: 'BDT',
    card_type: 'VISA-Dutch Bangla',
    risk_level: '0',
    ...overrides,
  };
}

function seed(paymentFields: Document = {}) {
  const key = parsePaymentCredentialEncryptionKey(HEX);
  assert.ok(key);
  const base = {
    _id: paymentId,
    bookingId,
    paymentType: 'Full',
    channel: 'SSLCommerz',
    method: 'Card',
    status: 'Pending',
    amount: { amount: Long.fromNumber(12_000), currency: 'BDT' },
    tranId,
    idempotencyKey: 'idem-1',
    gatewayMode: 'Sandbox',
    gatewayStoreId: 'sandbox-store',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...paymentFields,
  };
  return fakeDb({
    [C.payments]: [base],
    [C.bookings]: [{
      _id: bookingId, packageId, departureId, status: 'Pending', submittedAt: new Date(),
      reference: 'TO-2026-001',
      participantCounts: { adult: Long.fromNumber(2), child: Long.ZERO, infant: Long.ZERO },
      statusHistory: [],
      createdAt: new Date(),
    }],
    [C.packages]: [{ _id: packageId, confirmationMode: 'AutoPayment', status: 'Published' }],
    [C.departures]: [{ _id: departureId, capacity: Long.fromNumber(10), confirmedSeats: Long.ZERO, status: 'Scheduled' }],
    [C.paymentGatewaySettings]: [{
      key: 'primary', enabled: true, mode: 'Sandbox', storeId: 'sandbox-store',
      encryptedStorePassword: encryptPaymentCredential('store-password', key),
      updatedBy: new ObjectId(), createdAt: new Date(), updatedAt: new Date(),
    }],
    [C.notifications]: [], [C.notificationTemplates]: [],
  });
}

function mockProvider(payload: Record<string, unknown>) {
  const original = globalThis.fetch;
  let seen = '';
  globalThis.fetch = async (input: unknown) => { seen = String(input); return Response.json(payload); };
  return { restore: () => { globalThis.fetch = original; }, seen: () => seen };
}

test.beforeEach(() => {
  process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY = HEX;
  resetEnvCache();
});
test.after(() => { delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY; resetEnvCache(); });

test('a valid sandbox IPN verifies once and confirms the pending booking', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse());
  try {
    const result = await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1');
    assert.equal(result.status, 'Verified');
    assert.match(provider.seen(), /sandbox\.sslcommerz\.com\/validator/); // routed to sandbox
    const payment = db.collection(C.payments) as unknown as { findOne: (f: Document) => Promise<Document | null> };
    assert.equal((await payment.findOne({ tranId }))?.status, 'Verified');
    // booking confirmed only after the verified payment
    const booking = await (db.collection(C.bookings) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: bookingId });
    assert.equal(booking?.status, 'Confirmed');
    const verifiedAudit = (db as unknown as { auditEvents: Document[] }).auditEvents.find((e) => e.action === 'payment.sslcommerz.verified');
    assert.ok(verifiedAudit, 'verified action is audited');
    assert.equal(verifiedAudit.outcome, 'Success');
  } finally { provider.restore(); }
});

test('a duplicate IPN is idempotent and never double-confirms', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse());
  try {
    await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1');
    const second = await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-2');
    assert.equal(second.status, 'Verified');
    const verifiedAudits = (db as unknown as { auditEvents: Document[] }).auditEvents.filter((e) => e.action === 'payment.sslcommerz.verified');
    assert.equal(verifiedAudits.length, 1, 'verification is recorded exactly once');
  } finally { provider.restore(); }
});

test('an amount mismatch is held for review without accepting funds', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse({ amount: '999.00' }));
  try {
    const result = await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1');
    assert.equal(result.status, 'PendingVerification');
    const payment = await (db.collection(C.payments) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: paymentId });
    assert.equal(payment?.status, 'PendingVerification');
    const booking = await (db.collection(C.bookings) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: bookingId });
    assert.equal(booking?.status, 'Pending', 'booking is never confirmed on mismatch');
    const review = (db as unknown as { auditEvents: Document[] }).auditEvents.find((e) => e.action === 'payment.sslcommerz.needs_review');
    assert.ok(review, 'mismatch is audited');
    assert.equal(review.outcome, 'Failed');
  } finally { provider.restore(); }
});

test('a currency mismatch is held for review and never confirms', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse({ currency: 'USD' }));
  try {
    const result = await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1');
    assert.equal(result.status, 'PendingVerification');
    const booking = await (db.collection(C.bookings) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: bookingId });
    assert.equal(booking?.status, 'Pending');
  } finally { provider.restore(); }
});

test('risk level 1 is held for manual review and never auto-confirms', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse({ risk_level: 1 }));
  try {
    const result = await verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1');
    assert.equal(result.status, 'PendingVerification');
    const booking = await (db.collection(C.bookings) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: bookingId });
    assert.equal(booking?.status, 'Pending');
  } finally { provider.restore(); }
});

test('a provider transaction that does not match our identifiers is rejected', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse({ tran_id: 'TOOTHER0123456789AB' }));
  try {
    await assert.rejects(
      verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1'),
      /could not verify/i,
    );
  } finally { provider.restore(); }
});

test('an INVALID provider response never verifies the payment', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse({ status: 'INVALID' }));
  try {
    await assert.rejects(
      verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1'),
      /could not verify/i,
    );
    const payment = await (db.collection(C.payments) as unknown as { findOne: (f: Document) => Promise<Document | null> }).findOne({ _id: paymentId });
    assert.equal(payment?.status, 'Pending');
  } finally { provider.restore(); }
});

test('re-validating an already-verified payment with different details is a conflict', async () => {
  const db = seed({ status: 'Verified', verifiedAt: new Date() });
  const provider = mockProvider(providerResponse({ amount: '1.00' }));
  try {
    await assert.rejects(
      verifyAndRecordSslCommerzPayment(db, tranId, valId, 'corr-1'),
      /already verified/i,
    );
  } finally { provider.restore(); }
});

test('malformed transaction identifiers are rejected before any provider call', async () => {
  const db = seed();
  const provider = mockProvider(providerResponse());
  try {
    await assert.rejects(
      verifyAndRecordSslCommerzPayment(db, 'not-a-tran', 'bad val/id', 'corr-1'),
      /identifiers are invalid/i,
    );
    assert.equal(provider.seen(), '', 'provider is never contacted for malformed ids');
  } finally { provider.restore(); }
});
