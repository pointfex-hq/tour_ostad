import type { Metadata } from 'next';
import './globals.css';
import { PublicFrame } from '@/components/public-frame';
import { LanguageProvider } from '@/components/language-provider';
import { CompanyBrandingProvider } from '@/components/company-branding-provider';

export const metadata: Metadata = { title: 'Tour Ostad - Explore Bangladesh', description: 'Thoughtful tours across Bangladesh.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LanguageProvider><CompanyBrandingProvider><PublicFrame>{children}</PublicFrame></CompanyBrandingProvider></LanguageProvider></body></html>;
}
