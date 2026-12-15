import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { workspacePathForRoles, type WorkspacePath } from '@/lib/role-routing';
import { ApiError } from './api-envelope';
import { sessionActor } from './admin-actor';
import { USE_MOCK_API } from '../runtime-mode';

export async function requireWorkspaceRole(workspace: WorkspacePath): Promise<void> {
  if (USE_MOCK_API) return;

  const cookieHeader = (await cookies())
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join('; ');

  let actor;
  try {
    actor = await sessionActor(new Request('http://tour-ostad.internal', {
      headers: { cookie: cookieHeader },
    }));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHORIZED') {
      redirect(`/auth/login?next=${encodeURIComponent(workspace)}`);
    }
    throw error;
  }

  const actorWorkspace = workspacePathForRoles(actor.roles);
  if (actorWorkspace !== workspace) {
    redirect(actorWorkspace ?? '/auth/login');
  }
}
