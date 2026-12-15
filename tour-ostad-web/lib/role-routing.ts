export type WorkspacePath = '/admin' | '/staff' | '/account';

export function workspacePathForRoles(roles: readonly string[]): WorkspacePath | null {
  if (roles.includes('Admin')) return '/admin';
  if (roles.some((role) => ['TourManager', 'Guide', 'Staff'].includes(role))) return '/staff';
  if (roles.includes('Customer')) return '/account';
  return null;
}
