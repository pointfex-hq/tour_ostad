import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { verifyAndRecordSslCommerzPayment } from '@/lib/payments/sslcommerz-payment-service';
import { getEnv } from '@/lib/server/env';
import { ApiError, correlationId, fail } from '@/lib/server/api-envelope';
import { enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function callbackFields(request: Request) {
  const url = new URL(request.url);
  const values = new Map<string, string>();
  for (const [key, value] of url.searchParams) values.set(key, value);
  if (request.method !== 'GET') {
    const form = await request.formData();
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') values.set(key, value);
    }
  }
  return values;
}

async function handleCallback(request: Request) {
  const correlation = correlationId(request);
  let result = 'failed';
  let bookingId: string | null = null;
  try {
    enforceRateLimit(request, 'sslcommerz-callback', 120);
    const fields = await callbackFields(request);
    const requestedResult = fields.get('result');
    const tranId = fields.get('tran_id');
    if (tranId && /^TO[A-F\d]{20}$/i.test(tranId)) {
      const payment = await (await getDatabase()).collection(COLLECTIONS.payments).findOne(
        { tranId },
        { projection: { bookingId: 1 } },
      );
      if (payment?.bookingId) bookingId = String(payment.bookingId);
    }
    if (requestedResult === 'cancelled') {
      result = 'cancelled';
    } else if (requestedResult === 'failed') {
      result = 'failed';
    } else {
      const valId = fields.get('val_id');
      if (!tranId || !valId) throw new ApiError('VALIDATION_ERROR', 'SSLCommerz callback is missing transaction details.');
      const verified = await verifyAndRecordSslCommerzPayment(await getDatabase(), tranId, valId, correlation);
      result = verified.status === 'Verified' ? 'success' : 'review';
      bookingId = verified.bookingId;
      return Response.redirect(
        new URL(`/checkout/${verified.bookingId}?payment=${result}`, getEnv().appBaseUrl),
        303,
      );
    }
    const callbackBookingId = fields.get('value_a');
    if (!bookingId && callbackBookingId && /^[a-f\d]{24}$/i.test(callbackBookingId)) {
      bookingId = callbackBookingId;
    }
    if (bookingId && /^[a-f\d]{24}$/i.test(bookingId)) {
      return Response.redirect(
        new URL(`/checkout/${bookingId}?payment=${result}`, getEnv().appBaseUrl),
        303,
      );
    }
    throw new ApiError('VALIDATION_ERROR', 'SSLCommerz callback did not include a booking reference.');
  } catch (error) {
    if (bookingId && /^[a-f\d]{24}$/i.test(bookingId)) {
      return Response.redirect(
        new URL(`/checkout/${bookingId}?payment=review`, getEnv().appBaseUrl),
        303,
      );
    }
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
}

export async function GET(request: Request) {
  return handleCallback(request);
}

export async function POST(request: Request) {
  return handleCallback(request);
}
