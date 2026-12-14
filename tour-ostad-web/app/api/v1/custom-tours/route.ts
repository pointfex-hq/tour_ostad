import { plan, days } from '@/lib/custom-plan';
import { getDatabase } from '@/lib/db/get-database';
import { parseJsonBody } from '@/lib/server/validate';
import { ok, fail, correlationId } from '@/lib/server/api-envelope';
import { enforceRateLimit } from '@/lib/server/rate-limit';
export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'custom-tour', 10);
    const input = await parseJsonBody(request, plan, 24000);
    const db = await getDatabase();
    const { insertedId } = await db.collection('customTours').insertOne({
      ...input,
      duration: days(input.start, input.end),
      createdAt: new Date(),
      status: 'New',
    });
    return ok({ id: insertedId });
  } catch (error) {
    return fail(error, correlationId(request));
  }
}
