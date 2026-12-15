import { createHash } from 'node:crypto';
import { Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { confirmBookingFromVerifiedPayment } from '@/lib/bookings/booking-state-repository';
import { queuePaymentStatusNotifications } from '@/lib/notifications/notification-triggers';
import {
  decryptPaymentCredential,
  parsePaymentCredentialEncryptionKey,
} from './sslcommerz-credentials';
import {
  findSslCommerzSettings,
  type SslCommerzSettingsRecord,
} from './sslcommerz-settings';
import { validateSslCommerzTransaction } from './sslcommerz-client';
import { getEnv } from '@/lib/server/env';
import { ApiError } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';

function exactInteger(value: unknown): number {
  if (value instanceof Long) {
    const number = value.toNumber();
    if (Number.isSafeInteger(number)) return number;
  }
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  throw new ApiError('SERVICE_ERROR', 'Stored payment amount is invalid.');
}

function paymentMethod(value: unknown): 'Card' | 'bKash' | 'Nagad' | 'Rocket' {
  const type = typeof value === 'string' ? value.toLowerCase() : '';
  if (type.includes('bkash')) return 'bKash';
  if (type.includes('nagad')) return 'Nagad';
  if (type.includes('rocket')) return 'Rocket';
  return 'Card';
}

function positiveNumber(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : null;
}

async function credentials(settings: SslCommerzSettingsRecord) {
  const key = parsePaymentCredentialEncryptionKey(getEnv().paymentCredentialEncryptionKey);
  if (!key) throw new ApiError('SERVICE_ERROR', 'Payment credential encryption is not configured on the server.');
  try {
    return {
      storeId: settings.storeId,
      storePassword: decryptPaymentCredential(settings.encryptedStorePassword, key),
    };
  } catch {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz credentials could not be decrypted. Update them in Admin settings.');
  }
}

export async function verifyAndRecordSslCommerzPayment(
  db: Db,
  tranId: string,
  valId: string,
  correlationId: string,
) {
  if (!/^TO[A-F\d]{20}$/i.test(tranId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(valId)) {
    throw new ApiError('VALIDATION_ERROR', 'SSLCommerz transaction identifiers are invalid.');
  }
  const payment = await db.collection(COLLECTIONS.payments).findOne({ tranId });
  if (!payment) throw new ApiError('NOT_FOUND', 'Payment attempt not found.');

  const settings = await findSslCommerzSettings(db);
  if (!settings || !settings.enabled) {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz payments are not enabled.');
  }
  const merchant = await credentials(settings);
  const mode = payment.gatewayMode === 'Live' || payment.gatewayMode === 'Sandbox'
    ? payment.gatewayMode
    : settings.mode;
  const storeId = typeof payment.gatewayStoreId === 'string'
    ? payment.gatewayStoreId
    : merchant.storeId;
  const validation = await validateSslCommerzTransaction(mode, {
    ...merchant,
    storeId,
    valId,
  });
  if (
    !['VALID', 'VALIDATED'].includes(String(validation.status).toUpperCase())
    || validation.tran_id !== tranId
    || validation.val_id !== valId
    || validation.store_id !== storeId
  ) {
    throw new ApiError('VALIDATION_ERROR', 'SSLCommerz could not verify this transaction.');
  }

  const expectedAmount = exactInteger((payment.amount as Document).amount);
  const actualAmount = positiveNumber(validation.amount);
  const amountMismatch = actualAmount === null || actualAmount !== expectedAmount;
  const currencyMismatch = String(validation.currency ?? '').toUpperCase() !== 'BDT';
  const riskHold = validation.risk_level === 1 || validation.risk_level === '1';
  const needsReview = amountMismatch || currencyMismatch || riskHold;
  const now = new Date();
  const actualWholeAmount = actualAmount !== null && Number.isSafeInteger(Math.round(actualAmount))
    ? Math.round(actualAmount)
    : expectedAmount;
  const gatewayTransaction = {
    bookingId: payment.bookingId,
    paymentId: payment._id,
    provider: 'SSLCommerz',
    tranId,
    valId,
    providerStatus: String(validation.status),
    mappedStatus: needsReview ? 'Pending' : 'Verified',
    amount: { amount: Long.fromNumber(actualWholeAmount), currency: 'BDT' },
    amountMismatch,
    currencyMismatch,
    riskLevel: typeof validation.risk_level === 'string' ? validation.risk_level : null,
    rawPayloadHash: createHash('sha256').update(JSON.stringify(validation)).digest('hex'),
    validatedAt: now,
  };
  if (payment.status === 'Verified' && needsReview) {
    throw new ApiError('CONFLICT', 'This payment was already verified with different transaction details.');
  }
  await db.collection(COLLECTIONS.gatewayTransactions).updateOne(
    { tranId },
    {
      $set: { ...gatewayTransaction, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  if (needsReview) {
    const reason = riskHold
      ? 'SSLCommerz flagged this transaction for manual review.'
      : 'Provider amount or currency does not match the booking; manual review is required.';
    await db.collection(COLLECTIONS.payments).updateOne(
      { _id: payment._id, status: { $in: ['Pending', 'PendingVerification'] } },
      {
        $set: {
          status: 'PendingVerification',
          rejectionReason: reason,
          updatedAt: now,
        },
      },
    );
    await recordAudit({
      actorType: 'provider',
      action: 'payment.sslcommerz.needs_review',
      targetType: 'payment',
      targetId: (payment._id as ObjectId).toHexString(),
      outcome: 'failure',
      reason,
      correlationId,
      detail: { tranId, valId },
    });
    return {
      bookingId: (payment.bookingId as ObjectId).toHexString(),
      paymentId: (payment._id as ObjectId).toHexString(),
      status: 'PendingVerification' as const,
    };
  }

  let newlyVerified = false;
  if (payment.status !== 'Verified') {
    const update = await db.collection(COLLECTIONS.payments).updateOne(
      { _id: payment._id, status: { $in: ['Pending', 'PendingVerification'] } },
      {
        $set: {
          status: 'Verified',
          method: paymentMethod(validation.card_type),
          verifiedAt: now,
          updatedAt: now,
          rejectionReason: null,
        },
      },
    );
    newlyVerified = update.modifiedCount === 1;
    if (!newlyVerified) {
      const current = await db.collection(COLLECTIONS.payments).findOne({ _id: payment._id }, { projection: { status: 1 } });
      if (current?.status !== 'Verified') {
        throw new ApiError('CONFLICT', 'Payment status changed while verification was completing.');
      }
    }
  }

  const booking = await db.collection(COLLECTIONS.bookings).findOne({ _id: payment.bookingId });
  if (!booking) throw new ApiError('SERVICE_ERROR', 'The booking for this payment was not found.');
  if (booking.status === 'Pending') {
    await confirmBookingFromVerifiedPayment(
      db,
      (payment.bookingId as ObjectId).toHexString(),
      (payment._id as ObjectId).toHexString(),
      now,
    );
  } else {
    await queuePaymentStatusNotifications(db, (payment._id as ObjectId).toHexString(), now);
  }
  if (newlyVerified) {
    await recordAudit({
      actorType: 'provider',
      action: 'payment.sslcommerz.verified',
      targetType: 'payment',
      targetId: (payment._id as ObjectId).toHexString(),
      outcome: 'success',
      correlationId,
      detail: { tranId, valId, amount: expectedAmount, currency: 'BDT' },
    });
  }

  return {
    bookingId: (payment.bookingId as ObjectId).toHexString(),
    paymentId: (payment._id as ObjectId).toHexString(),
    status: 'Verified' as const,
  };
}
