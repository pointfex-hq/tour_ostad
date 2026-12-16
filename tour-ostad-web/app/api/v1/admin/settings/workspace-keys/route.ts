import { ObjectId } from 'mongodb';
import { z } from 'zod';
import {
  adminNotificationOptions,
  runAdminNotificationRoute,
} from '@/lib/notifications/admin-notification-route';
import {
  getWorkspaceKeyStatuses,
  saveWorkspaceKey,
} from '@/lib/server/workspace-keys';
import { requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  currentPassword: z.string().max(128),
  adminKey: z.string().trim().min(24).max(256).optional(),
  staffKey: z.string().trim().min(24).max(256).optional(),
}).refine((input) => input.adminKey !== undefined || input.staffKey !== undefined, {
  message: 'Enter at least one new workspace key.',
});

export async function GET(request: Request) {
  return runAdminNotificationRoute(
    request,
    'admin-workspace-keys-read',
    async ({ db }) => ({ data: await getWorkspaceKeyStatuses(db) }),
    'workspace.keys.access.denied',
  );
}

export async function PUT(request: Request) {
  return runAdminNotificationRoute(
    request,
    'admin-workspace-keys-write',
    async ({ db, actor, correlation }) => {
      const input = await parseJsonBody(request, updateSchema);
      await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
      const updatedRoles: string[] = [];

      if (input.adminKey !== undefined) {
        await saveWorkspaceKey(db, {
          role: 'admin',
          value: input.adminKey,
          updatedBy: new ObjectId(actor.id),
        });
        updatedRoles.push('admin');
      }
      if (input.staffKey !== undefined) {
        await saveWorkspaceKey(db, {
          role: 'staff',
          value: input.staffKey,
          updatedBy: new ObjectId(actor.id),
        });
        updatedRoles.push('staff');
      }

      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'workspace.keys.updated',
        targetType: 'workspace_key_settings',
        targetId: updatedRoles.join(','),
        outcome: 'success',
        correlationId: correlation,
        detail: { roles: updatedRoles },
      });

      return { data: await getWorkspaceKeyStatuses(db) };
    },
    'workspace.keys.access.denied',
  );
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
