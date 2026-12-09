import type { Metadata } from 'next';
import './globals.css';
import { PublicFrame } from '@/components/public-frame';
import { LanguageProvider } from '@/components/language-provider';

export const metadata: Metadata = { title: 'Tour Ostad - Explore Bangladesh', description: 'Thoughtful tours across Bangladesh.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LanguageProvider><PublicFrame>{children}</PublicFrame></LanguageProvider></body></html>;
}
