import type { ReactNode } from 'react';
import AdminWorkspace from './admin-workspace';
import { requireWorkspaceRole } from '@/lib/server/workspace-role-access';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireWorkspaceRole('/admin');
  return <AdminWorkspace>{children}</AdminWorkspace>;
}
