'use client';
import { createContext, useContext, useState } from 'react';
import { PasswordInput } from '@/components/password-input';
const Access = createContext('');
export function DashboardAccess({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState('');
  return (
    <Access.Provider value={key}>
      <details className="dashboard-key">
        <summary>Analytics access</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setKey(String(new FormData(e.currentTarget).get('key')));
            e.currentTarget.reset();
          }}
        >
          <PasswordInput
            label="Admin access key"
            name="key"
            required
            placeholder="Enter your admin access key"
          />
          <button className="outline-button">Connect</button>
        </form>
      </details>
      {children}
    </Access.Provider>
  );
}
export function useAdminKey() {
  return useContext(Access);
}
export async function dashboard<T>(
  path: string,
  key: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch('/api/v1' + path, {
    ...options,
    headers: {
      authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });
  if (!res.ok) throw Error();
  return (await res.json()).data;
}
