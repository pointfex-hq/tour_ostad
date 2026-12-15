'use client';
import { usePathname } from 'next/navigation';
import { SiteHeader, SiteFooter } from './site-shell';

export function PublicFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/staff' ||
    path.startsWith('/staff/') ||
    path === '/account' ||
    path.startsWith('/account/')
  ) {
    return <main>{children}</main>;
  }
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
