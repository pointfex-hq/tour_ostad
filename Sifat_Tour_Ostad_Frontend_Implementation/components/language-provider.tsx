'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Language = 'en' | 'bn';
type Dictionary = Record<string, string>;

const bn: Dictionary = {
  'Discover': 'আবিষ্কার করুন', 'Tours': 'ট্যুরসমূহ', 'Our story': 'আমাদের গল্প', 'Contact': 'যোগাযোগ',
  'Explore departures': 'ট্যুর দেখুন', 'New season, new stories - discover Bangladesh with Tour Ostad': 'নতুন মৌসুম, নতুন গল্প — Tour Ostad-এর সাথে বাংলাদেশ আবিষ্কার করুন',
  'Saved': 'সংরক্ষিত', 'Saved tours': 'সংরক্ষিত ট্যুর', 'Sign in': 'সাইন ইন', 'All tours': 'সব ট্যুর', 'Why Tour Ostad': 'কেন Tour Ostad',
  'Talk to us': 'আমাদের সাথে কথা বলুন', 'FAQs': 'জিজ্ঞাসা', 'Terms & policies': 'শর্ত ও নীতিমালা', 'Stay curious': 'কৌতূহলী থাকুন',
  'Join': 'যোগ দিন', 'The Bangladesh you haven\'t met yet': 'আপনার অচেনা বাংলাদেশ', 'Take the scenic route.': 'সুন্দর পথটি বেছে নিন।',
  'Thoughtful trips across Bangladesh, made for people who want to feel a place - not just see it.': 'বাংলাদেশজুড়ে যত্নে তৈরি ভ্রমণ, যারা শুধু দেখতে নয়—একটি জায়গাকে অনুভব করতে চান তাদের জন্য।',
  'Find your next story': 'আপনার পরের গল্প খুঁজুন', 'Why Tour Ostad?': 'কেন Tour Ostad?', 'Where to?': 'কোথায় যাবেন?', 'Search a destination': 'গন্তব্য খুঁজুন',
  'When': 'কখন', 'Any date': 'যেকোনো তারিখ', 'Trip mood': 'ভ্রমণের ধরন', 'Anything goes': 'যেকোনোটি', 'Travellers': 'ভ্রমণকারী',
  '2 travellers': '২ জন ভ্রমণকারী', 'Search': 'খুঁজুন', 'Popular right now': 'এখন জনপ্রিয়', 'See all tours ↗': 'সব ট্যুর দেখুন ↗',
  'Small groups': 'ছোট দল', 'Local at heart': 'স্থানীয় অনুভব', 'Easy from start': 'শুরু থেকেই সহজ', 'Good impact': 'ভালো প্রভাব',
  'The road is the point.': 'পথটাই আসল গল্প।', 'Meet our story': 'আমাদের গল্প জানুন', 'Good trips only': 'শুধু ভালো ভ্রমণ',
  'Anywhere': 'যেকোনো জায়গা', 'Sajek Valley': 'সাজেক ভ্যালি', 'Saint Martin': 'সেন্ট মার্টিন', 'Sylhet': 'সিলেট', 'Sundarbans': 'সুন্দরবন',
  'December 2026': 'ডিসেম্বর ২০২৬', 'January 2027': 'জানুয়ারি ২০২৭', 'February 2027': 'ফেব্রুয়ারি ২০২৭', 'Slow and easy': 'ধীরে ও স্বচ্ছন্দে', 'Wild and high': 'পাহাড় ও রোমাঞ্চ', 'Sea and sun': 'সমুদ্র ও রোদ',
  '1 traveller': '১ জন ভ্রমণকারী', '3 travellers': '৩ জন ভ্রমণকারী', '4+ travellers': '৪+ জন ভ্রমণকারী'
};

const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; t: (value: string) => string }>({ language: 'en', setLanguage: () => undefined, t: (value) => value });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');
  useEffect(() => {
    const saved = window.localStorage.getItem('tour-ostad-language') as Language | null;
    if (saved === 'bn') setLanguage('bn');
  }, []);
  useEffect(() => {
    window.localStorage.setItem('tour-ostad-language', language);
    document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t: (text: string) => language === 'bn' ? (bn[text] ?? text) : text }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }
