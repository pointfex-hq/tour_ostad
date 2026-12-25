import { changeCustomerAccess } from '@/lib/customers/customer-repository';
import { customerAccessChangeSchema } from '@/lib/customers/customer-validation';
import { adminCustomerOptions, runAdminCustomerRoute } from '@/lib/customers/admin-customer-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: RouteContext<'/api/v1/admin/customers/[customerId]/unblock'>,
) {
  return runAdminCustomerRoute(request, 'unblock', async ({ db, actor, correlation }) => {
    const { customerId } = await context.params;
    const input = await parseJsonBody(request, customerAccessChangeSchema);
    const customer = await db.client.withSession(session => session.withTransaction(async () => {
      const updated = await changeCustomerAccess(db, customerId, 'unblock', session);
      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'customer.unblocked',
        targetType: 'customer',
        targetId: customerId,
        outcome: 'success',
        reason: input.reason,
        correlationId: correlation,
      }, { db, session });
      return updated;
    }));
    return { data: customer };
  });
}

export function OPTIONS(request: Request) {
  return adminCustomerOptions(request);
}
