import type { ReactNode } from 'react';
import StaffWorkspace from './staff-workspace';
import { requireWorkspaceRole } from '@/lib/server/workspace-role-access';

export default async function StaffLayout({ children }: { children: ReactNode }) {
  await requireWorkspaceRole('/staff');
  return <StaffWorkspace>{children}</StaffWorkspace>;
}
