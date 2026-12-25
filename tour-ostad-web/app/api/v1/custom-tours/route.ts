import { Int32 } from 'mongodb';
import { plan, days } from '@/lib/custom-plan';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { parseJsonBody } from '@/lib/server/validate';
import { ok, fail, correlationId } from '@/lib/server/api-envelope';
import { enforceRateLimit } from '@/lib/server/rate-limit';
export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'custom-tour', 10);
    const input = await parseJsonBody(request, plan, 24000);
    const db = await getDatabase();
    const now = new Date();
    const { insertedId } = await db.collection(COLLECTIONS.customTours).insertOne({
      ...input,
      adults: new Int32(input.adults),
      children: new Int32(input.children),
      infants: new Int32(input.infants),
      duration: new Int32(days(input.start, input.end)),
      createdAt: now,
      updatedAt: now,
      status: 'New',
    });
    return ok({ id: insertedId });
  } catch (error) {
    return fail(error, correlationId(request));
  }
}
