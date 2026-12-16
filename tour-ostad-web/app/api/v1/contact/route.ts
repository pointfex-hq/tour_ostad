import { COLLECTIONS } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { ok, withApi } from '@/lib/server/api-envelope';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';
import { contactInquirySchema } from '@/lib/contact/contact-inquiry-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = withApi(async (request, requestId) => {
  const rateLimit = enforceRateLimit(request, 'contact-inquiry', 5);
  const input = await parseJsonBody(request, contactInquirySchema, 8_000);
  const now = new Date();
  const { insertedId } = await (await getDatabase())
    .collection(COLLECTIONS.contactInquiries)
    .insertOne({
      ...input,
      status: 'New',
      createdAt: now,
      updatedAt: now,
    });
  const response = ok({ id: insertedId.toHexString() }, { requestId });
  response.headers.set('X-RateLimit-Limit', String(rateLimit.limit));
  response.headers.set('X-RateLimit-Remaining', String(rateLimit.remaining));
  response.headers.set('X-RateLimit-Reset', String(Math.ceil(rateLimit.resetAt / 1000)));
  return response;
});
