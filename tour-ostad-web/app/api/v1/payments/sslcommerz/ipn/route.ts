import { getDatabase } from '@/lib/db/get-database';
import { verifyAndRecordSslCommerzPayment } from '@/lib/payments/sslcommerz-payment-service';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const correlation = correlationId(request);
  try {
    enforceRateLimit(request, 'sslcommerz-ipn', 120);
    const form = await request.formData();
    const tranId = form.get('tran_id');
    const valId = form.get('val_id');
    if (typeof tranId !== 'string' || typeof valId !== 'string') {
      throw new ApiError('VALIDATION_ERROR', 'SSLCommerz IPN is missing transaction identifiers.');
    }
    const result = await verifyAndRecordSslCommerzPayment(
      await getDatabase(),
      tranId,
      valId,
      correlation,
    );
    const response = ok(result, { correlationId: correlation });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
}
