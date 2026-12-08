import type { Metadata } from 'next';
import './globals.css';
import { SiteHeader, SiteFooter } from '@/components/site-shell';
import { LanguageProvider } from '@/components/language-provider';

export const metadata: Metadata = { title: 'Tour Ostad - Explore Bangladesh', description: 'Thoughtful tours across Bangladesh.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LanguageProvider><SiteHeader /><main>{children}</main><SiteFooter /></LanguageProvider></body></html>;
}
