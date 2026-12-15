'use client';

import { createContext, useContext, type ReactNode } from 'react';

const AdminLogoutContext = createContext<(() => Promise<void>) | null>(null);

export function AdminLogoutProvider({
  logout,
  children,
}: {
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <AdminLogoutContext.Provider value={logout}>
      {children}
    </AdminLogoutContext.Provider>
  );
}

export function useAdminLogout() {
  const logout = useContext(AdminLogoutContext);
  if (!logout) {
    throw new Error('AdminLogoutProvider is missing.');
  }
  return logout;
}
