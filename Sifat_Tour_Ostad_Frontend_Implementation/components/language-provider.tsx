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
  , 'Your next story starts here': 'আপনার পরের গল্প এখান থেকেই শুরু', 'Find your kind of': 'আপনার পছন্দের', 'away.': 'ভ্রমণ খুঁজুন।'
  , 'From a one-day food crawl to a four-day cloud chase. Filter by mood, place, or simply follow your curiosity.': 'এক দিনের খাবার ভ্রমণ থেকে চার দিনের মেঘছোঁয়া অভিযান—পছন্দ, জায়গা বা কৌতূহল অনুযায়ী খুঁজে নিন।'
  , 'Search tours': 'ট্যুর খুঁজুন', 'Trip style': 'ভ্রমণের ধরন', 'All trip styles': 'সব ধরনের ভ্রমণ', 'Mountains': 'পাহাড়', 'Beach': 'সমুদ্রসৈকত', 'Green and wild': 'সবুজ ও বন্য প্রকৃতি', 'Duration': 'সময়কাল', 'Any duration': 'যেকোনো সময়কাল', '1-2 days': '১–২ দিন', '3-4 days': '৩–৪ দিন', 'Sort by': 'সাজান', 'Sort: Recommended': 'সাজান: প্রস্তাবিত', 'Price: low to high': 'দাম: কম থেকে বেশি', 'Newest': 'নতুনগুলো আগে', 'stories': 'টি গল্প'
  , 'We are listening': 'আমরা শুনছি', 'Let us plan a good one.': 'চলুন, ভালো একটি ভ্রমণ পরিকল্পনা করি।', 'Questions about a tour, a group trip, or just where to start? Tell us what is on your mind.': 'ট্যুর, দলীয় ভ্রমণ বা কোথা থেকে শুরু করবেন—যেকোনো প্রশ্ন আমাদের জানান।', 'Your name': 'আপনার নাম', 'e.g. Sifat Rahman': 'যেমন: সিফাত রহমান', 'Email address': 'ইমেইল ঠিকানা', 'Topic': 'বিষয়', 'Choose a topic': 'বিষয় বেছে নিন', 'A tour question': 'ট্যুর সম্পর্কিত প্রশ্ন', 'Booking support': 'বুকিং সহায়তা', 'Mobile number': 'মোবাইল নম্বর', 'Your note': 'আপনার বার্তা', 'Tell us a little more...': 'আরও কিছু বিস্তারিত লিখুন...', 'Message sent - we will be in touch.': 'বার্তা পাঠানো হয়েছে—আমরা আপনার সাথে যোগাযোগ করব।', 'Send message': 'বার্তা পাঠান'
  , 'Payment status': 'পেমেন্টের অবস্থা', 'Payment submitted.': 'পেমেন্ট জমা হয়েছে।', 'Choose how to continue.': 'কীভাবে এগোবেন তা বেছে নিন।', 'Your TrxID is pending admin verification. We will notify you when the payment is reviewed.': 'আপনার TrxID অ্যাডমিন যাচাইয়ের অপেক্ষায় আছে। পেমেন্ট যাচাই হলে আমরা জানাব।', 'SSLCommerz is the default payment path. Manual fallback is available only when enabled by Tour Ostad.': 'SSLCommerz হলো নির্ধারিত পেমেন্ট পদ্ধতি। Tour Ostad চালু রাখলে তবেই ম্যানুয়াল পেমেন্ট ব্যবহার করা যাবে।', 'Method': 'পদ্ধতি', 'Sender number': 'প্রেরকের নম্বর', 'Transaction ID': 'লেনদেনের আইডি', 'Enter unique TrxID': 'ইউনিক TrxID লিখুন', 'Submit for verification': 'যাচাইয়ের জন্য জমা দিন', 'Pending Verification': 'যাচাই অপেক্ষমাণ', 'You can retry only if the payment is rejected or failed. A duplicate TrxID will be rejected.': 'পেমেন্ট প্রত্যাখ্যাত বা ব্যর্থ হলে তবেই আবার চেষ্টা করুন। একই TrxID পুনরায় গ্রহণ করা হবে না।', 'Back to account': 'অ্যাকাউন্টে ফিরুন'
  , 'Details': 'বিস্তারিত', 'Review': 'পর্যালোচনা', 'Payment': 'পেমেন্ট', 'Reserve your story': 'আপনার ভ্রমণ বুক করুন', 'Choose your group size. Your seats will be held for 15 minutes at the next step.': 'দলের আকার বেছে নিন। পরের ধাপে আপনার আসন ১৫ মিনিটের জন্য ধরে রাখা হবে।', 'adult': 'প্রাপ্তবয়স্ক', 'child': 'শিশু', 'infant': 'শিশু (২ বছরের কম)', 'Review booking': 'বুকিং পর্যালোচনা', 'Check the details': 'বিস্তারিত যাচাই করুন', 'adults': 'জন প্রাপ্তবয়স্ক', 'children': 'জন শিশু', 'Server total will be confirmed when the hold is created.': 'হোল্ড তৈরি হলে সার্ভার মোট মূল্য নিশ্চিত করবে।', 'Back': 'পেছনে', 'Hold seats for 15 minutes': '১৫ মিনিটের জন্য আসন ধরে রাখুন', 'Holding seats...': 'আসন ধরে রাখা হচ্ছে...'
  , 'Sajek, Slow & High': 'সাজেক, ধীরে ও উঁচুতে', 'Saint Martin Blue': 'সেন্ট মার্টিন নীল', 'Sylhet Tea Trails': 'সিলেটের চা-বাগানের পথ', 'Most loved': 'সবচেয়ে প্রিয়', 'Beach days': 'সমুদ্রের দিন', 'Fresh pick': 'নতুন পছন্দ', 'Clouds, quiet trails, and a little more time to take it all in.': 'মেঘ, নিরিবিলি পথ আর সবকিছু উপভোগ করার একটু বেশি সময়।', 'Salt air, clear water, and slow afternoons at the edge of the map.': 'লবণাক্ত বাতাস, স্বচ্ছ জল আর মানচিত্রের প্রান্তে ধীর দুপুর।', 'Tea gardens, river bends, and the greenest kind of reset.': 'চা-বাগান, নদীর বাঁক আর সবুজে ভরা এক নতুন শুরু।', 'See the story ↗': 'গল্পটি দেখুন ↗', 'seats left': 'টি আসন বাকি'
  , 'Save': 'সংরক্ষণ করুন', 'days': 'দিন', 'Sajek': 'সাজেক'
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
