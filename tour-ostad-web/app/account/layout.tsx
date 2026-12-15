import type { ReactNode } from 'react';
import AccountWorkspace from './account-workspace';
import { requireWorkspaceRole } from '@/lib/server/workspace-role-access';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireWorkspaceRole('/account');
  return <AccountWorkspace>{children}</AccountWorkspace>;
}
