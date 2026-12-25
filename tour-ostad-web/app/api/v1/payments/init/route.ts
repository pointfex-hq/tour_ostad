import { randomBytes } from 'node:crypto';
import { Long, ObjectId, type Document } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { decryptPaymentCredential, parsePaymentCredentialEncryptionKey } from '@/lib/payments/sslcommerz-credentials';
import { initiateSslCommerzCheckout } from '@/lib/payments/sslcommerz-client';
import { findSslCommerzSettings } from '@/lib/payments/sslcommerz-settings';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { getEnv } from '@/lib/server/env';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  bookingId: z.string().regex(/^[a-f\d]{24}$/i),
  paymentType: z.literal('Full'),
}).strict();

function storedAmount(value: unknown): number {
  if (value instanceof Long) {
    const amount = value.toNumber();
    if (Number.isSafeInteger(amount) && amount > 0) return amount;
  }
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  throw new ApiError('SERVICE_ERROR', 'The booking total is invalid.');
}

function appCallbackUrl(path: string, base: string): string {
  const url = new URL(path, base);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    throw new ApiError('SERVICE_ERROR', 'Set APP_BASE_URL to an HTTPS address before enabling SSLCommerz.');
  }
  return url.toString();
}

export async function POST(request: Request) {
  const correlation = correlationId(request);
  try {
    enforceRateLimit(request, 'sslcommerz-init', 15);
    let idempotencyKey: string;
    try {
      idempotencyKey = requireIdempotencyKey(request);
    } catch {
      throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.');
    }
    const input = await parseJsonBody(request, requestSchema);
    const db = await getDatabase();
    const prior = await db.collection(COLLECTIONS.payments).findOne({ idempotencyKey });
    if (prior) {
      if (
        !(prior.bookingId instanceof ObjectId)
        || prior.bookingId.toHexString() !== input.bookingId.toLowerCase()
      ) {
        throw new ApiError('CONFLICT', 'This Idempotency-Key was already used for a different booking.');
      }
      if (prior.status !== 'Pending') {
        throw new ApiError('CONFLICT', 'This payment attempt is no longer payable.');
      }
      if (typeof prior.gatewayUrl !== 'string' || !prior.gatewayUrl) {
        throw new ApiError('CONFLICT', 'This payment attempt is still being processed. Try again shortly.');
      }
      const response = ok({
        paymentId: (prior._id as ObjectId).toHexString(),
        tranId: String(prior.tranId),
        amount: storedAmount((prior.amount as Document).amount),
        gatewayUrl: String(prior.gatewayUrl),
      }, { correlationId: correlation });
      response.headers.set('Cache-Control', 'private, no-store');
      applyCors(request, response);
      return response;
    }

    const bookingId = new ObjectId(input.bookingId);
    const booking = await db.collection(COLLECTIONS.bookings).findOne({ _id: bookingId });
    if (!booking || booking.status !== 'Pending' || !(booking.submittedAt instanceof Date)) {
      throw new ApiError('CONFLICT', 'Only submitted pending bookings can start payment.');
    }
    const activePayment = await db.collection(COLLECTIONS.payments).findOne({
      bookingId,
      channel: 'SSLCommerz',
      status: { $in: ['Pending', 'PendingVerification', 'Verified'] },
    }, { sort: { createdAt: -1 } });
    if (activePayment) {
      if (activePayment.status === 'Pending' && typeof activePayment.gatewayUrl === 'string') {
        const response = ok({
          paymentId: (activePayment._id as ObjectId).toHexString(),
          tranId: String(activePayment.tranId),
          amount: storedAmount((activePayment.amount as Document).amount),
          gatewayUrl: activePayment.gatewayUrl,
        }, { correlationId: correlation });
        response.headers.set('Cache-Control', 'private, no-store');
        applyCors(request, response);
        return response;
      }
      throw new ApiError(
        'CONFLICT',
        activePayment.status === 'Verified'
          ? 'This booking already has a verified payment.'
          : 'A payment attempt for this booking is already pending verification.',
      );
    }
    const settings = await findSslCommerzSettings(db);
    if (!settings?.enabled) throw new ApiError('CONFLICT', 'SSLCommerz checkout is not enabled by an administrator.');
    const encryptionKey = parsePaymentCredentialEncryptionKey(getEnv().paymentCredentialEncryptionKey);
    if (!encryptionKey) throw new ApiError('SERVICE_ERROR', 'Payment credential encryption is not configured on the server.');
    let storePassword: string;
    try {
      storePassword = decryptPaymentCredential(settings.encryptedStorePassword, encryptionKey);
    } catch {
      throw new ApiError('SERVICE_ERROR', 'SSLCommerz credentials could not be decrypted. Update them in Admin settings.');
    }

    const amount = storedAmount((booking.total as Document).amount);
    const base = getEnv().appBaseUrl;
    const callback = (result: string) => appCallbackUrl(
      `/api/v1/payments/sslcommerz/callback?result=${result}`,
      base,
    );
    const successUrl = callback('success');
    const failUrl = callback('failed');
    const cancelUrl = callback('cancelled');
    const ipnUrl = appCallbackUrl('/api/v1/payments/sslcommerz/ipn', base);
    const paymentId = new ObjectId();
    const tranId = `TO${randomBytes(10).toString('hex').toUpperCase()}`;
    const now = new Date();
    const payment = {
      _id: paymentId,
      bookingId,
      paymentType: 'Full',
      channel: 'SSLCommerz',
      method: 'Card',
      status: 'Pending',
      amount: { amount: Long.fromNumber(amount), currency: 'BDT' },
      tranId,
      senderMobile: String((booking.contact as Document).mobile),
      proofMediaId: null,
      rejectionReason: null,
      gatewayMode: settings.mode,
      gatewayStoreId: settings.storeId,
      verifiedBy: null,
      verifiedAt: null,
      gatewayUrl: null,
      idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await db.collection(COLLECTIONS.payments).insertOne(payment);
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
        const duplicate = await db.collection(COLLECTIONS.payments).findOne({ idempotencyKey });
        if (typeof duplicate?.gatewayUrl === 'string') {
          const response = ok({
            paymentId: (duplicate._id as ObjectId).toHexString(),
            tranId: String(duplicate.tranId),
            amount: storedAmount((duplicate.amount as Document).amount),
            gatewayUrl: duplicate.gatewayUrl,
          }, { correlationId: correlation });
          response.headers.set('Cache-Control', 'private, no-store');
          applyCors(request, response);
          return response;
        }
        throw new ApiError('CONFLICT', 'This payment attempt is already being processed.');
      }
      throw error;
    }

    let gatewayUrl: string;
    try {
      const fields = new URLSearchParams({
        store_id: settings.storeId,
        store_passwd: storePassword,
        total_amount: amount.toFixed(2),
        currency: 'BDT',
        tran_id: tranId,
        success_url: successUrl,
        fail_url: failUrl,
        cancel_url: cancelUrl,
        ipn_url: ipnUrl,
        cus_name: String((booking.contact as Document).name),
        cus_email: String((booking.contact as Document).email),
        cus_phone: String((booking.contact as Document).mobile),
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        shipping_method: 'NO',
        product_name: 'Tour Ostad booking',
        product_category: 'Tour',
        product_profile: 'general',
        value_a: input.bookingId,
        value_b: paymentId.toHexString(),
      });
      gatewayUrl = await initiateSslCommerzCheckout(settings.mode, fields);
    } catch (error) {
      await db.collection(COLLECTIONS.payments).updateOne(
        { _id: paymentId, status: 'Pending' },
        {
          $set: {
            status: 'Failed',
            rejectionReason: 'SSLCommerz checkout could not be started. Please retry.',
            updatedAt: new Date(),
          },
        },
      );
      throw error;
    }
    await db.collection(COLLECTIONS.payments).updateOne(
      { _id: paymentId, status: 'Pending' },
      { $set: { gatewayUrl, updatedAt: new Date() } },
    );
    await recordAudit({
      actorType: 'guest',
      action: 'payment.sslcommerz.initiated',
      targetType: 'payment',
      targetId: paymentId.toHexString(),
      outcome: 'success',
      correlationId: correlation,
      detail: { bookingId: input.bookingId, amount, currency: 'BDT', mode: settings.mode },
    });
    const response = ok({
      paymentId: paymentId.toHexString(),
      tranId,
      amount,
      gatewayUrl,
    }, { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    applyCors(request, response);
    return response;
  }
}

export function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
