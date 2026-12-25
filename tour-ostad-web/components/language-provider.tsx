'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { staffBn } from './staff-translations';
import { adminBn } from './admin-translations';
import { userBn } from './user-translations';

export type Language = 'en' | 'bn';
type Dictionary = Record<string, string>;

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)]);
}

const bn: Dictionary = {
  // Brand & Navigation
  'বাংলা': 'বাংলা',
  'Discover': 'আবিষ্কার করুন',
  'Tours': 'ট্যুরসমূহ',
  'Our story': 'আমাদের গল্প',
  'Contact': 'যোগাযোগ',
  'Explore departures': 'ট্যুর দেখুন',
  'New season, new stories - discover Bangladesh with Tour Ostad':
    'নতুন মৌসুম, নতুন গল্প — Tour Ostad-এর সাথে বাংলাদেশ আবিষ্কার করুন',
  'Saved': 'সংরক্ষিত',
  'Saved tours': 'সংরক্ষিত ট্যুর',
  'Sign in': 'সাইন ইন',
  'All tours': 'সব ট্যুর',
  'Why Tour Ostad': 'কেন Tour Ostad',
  'Talk to us': 'আমাদের সাথে কথা বলুন',
  'FAQs': 'জিজ্ঞাসা',
  'Terms & policies': 'শর্ত ও নীতিমালা',
  'Stay curious': 'কৌতূহলী থাকুন',
  'Join': 'যোগ দিন',
  'Switch to English': 'English-এ দেখুন',
  'Switch to Bangla': 'বাংলায় দেখুন',

  // Homepage Hero & Sections
  "The Bangladesh you haven't met yet": 'আপনার অচেনা বাংলাদেশ',
  'Take the scenic route.': 'সুন্দর পথটি বেছে নিন।',
  'Thoughtful trips across Bangladesh, made for people who want to feel a place - not just see it.':
    'বাংলাদেশজুড়ে যত্নে তৈরি ভ্রমণ, যারা শুধু দেখতে নয়—একটি জায়গাকে অনুভব করতে চান তাদের জন্য।',
  'Hero image navigation': 'হিরো ছবির নেভিগেশন',
  'Previous hero image': 'আগের হিরো ছবি',
  'Next hero image': 'পরের হিরো ছবি',
  'Go to hero image': 'হিরো ছবিতে যান',
  'Find your next story': 'আপনার পরের গল্প খুঁজুন',
  'Why Tour Ostad?': 'কেন Tour Ostad?',
  'from 1,200+ curious travellers': '১,২০০+ কৌতূহলী ভ্রমণকারীর ভালোবাসা',
  'EXPLORE': 'ঘুরে দেখুন',
  'BANGLADESH': 'বাংলাদেশ',
  'GOOD': 'ভালো',
  'TRIPS': 'ভ্রমণ',
  'ONLY': 'সবসময়',
  'Slow days': 'ধীর দিনগুলো',
  'in Sajek': 'সাজেকে',
  'Blue days': 'নীল দিনগুলো',
  'in Saint Martin': 'সেন্ট মার্টিনে',
  'Pick a feeling': 'পছন্দের অনুভূতি বেছে নিন',
  'Popular right now': 'এখন জনপ্রিয়',
  'See all tours ↗': 'সব ট্যুর দেখুন ↗',
  'Small groups': 'ছোট দল',
  'More room for the good kind of quiet.': 'নির্জনে উপভোগ করার মতো প্রশস্ত সময়।',
  'Local at heart': 'স্থানীয় অনুভব',
  'People, food, stories - thoughtfully chosen.':
    'মানুষ, খাবার আর গল্প—সবই যত্ন নিয়ে বাছাই করা।',
  'Easy from start': 'শুরু থেকেই সহজ',
  'Clear prices, helpful humans, zero guesswork.':
    'স্বচ্ছ মূল্য, আন্তরিক সহায়তা, কোনো দ্বিধা নয়।',
  'Good impact': 'ভালো প্রভাব',
  'Leave lighter. Come back fuller.':
    'প্রকৃতির যত্নে ভ্রমণ করুন, সমৃদ্ধ মন নিয়ে ফিরুন।',
  'made for': 'তৈরি হয়েছে',
  'the curious': 'কৌতূহলীদের জন্য',
  'A different kind of travel company': 'ভিন্ন ধারার একটি ভ্রমণ সঙ্গী',
  'The road is the point.': 'পথটাই আসল গল্প।',
  'Tour Ostad is your local friend with a very long list of places to go. We build trips that feel considered, human, and a little bit unexpected.':
    'Tour Ostad আপনার সেই স্থানীয় বন্ধু, যার ঝুলিতে আছে ঘুরে দেখার অসংখ্য জায়গার তালিকা। আমরা এমন ভ্রমণ সাজাই যা আন্তরিক, মানবিক আর একটু ভিন্ন স্বাদের।',
  'Meet our story': 'আমাদের গল্প জানুন',
  'Good trips only': 'শুধু ভালো ভ্রমণ',

  // Search Bar & Filters
  'Where to?': 'কোথায় যাবেন?',
  'Search a destination': 'গন্তব্য খুঁজুন',
  'When': 'কখন',
  'Any date': 'যেকোনো তারিখ',
  'Choose a month': 'মাস বেছে নিন',
  'Select a travel date': 'ভ্রমণের তারিখ বেছে নিন',
  'Calendar days': 'ক্যালেন্ডারের দিন',
  'Trip mood': 'ভ্রমণের মেজাজ',
  'Anything goes': 'যেকোনোটি',
  'Travellers': 'ভ্রমণকারী',
  'Choose traveller count': 'ভ্রমণকারীর সংখ্যা বেছে নিন',
  'Custom group size': 'নিজের মতো দলের সংখ্যা',
  'Custom number of travellers': 'নিজের মতো ভ্রমণকারীর সংখ্যা',
  'Search': 'খুঁজুন',
  'Anywhere': 'যেকোনো জায়গা',
  'Sajek': 'সাজেক',
  'Sajek Valley': 'সাজেক ভ্যালি',
  'Saint Martin': 'সেন্ট মার্টিন',
  'Sylhet': 'সিলেট',
  'Sundarbans': 'সুন্দরবন',
  'December 2026': 'ডিসেম্বর ২০২৬',
  'January 2027': 'জানুয়ারি ২০২৭',
  'February 2027': 'ফেব্রুয়ারি ২০২৭',
  'Slow and easy': 'ধীরে ও স্বচ্ছন্দে',
  'Wild and high': 'পাহাড় ও রোমাঞ্চ',
  'Sea and sun': 'সমুদ্র ও রোদ',
  '1 traveller': '১ জন ভ্রমণকারী',
  '2 travellers': '২ জন ভ্রমণকারী',
  '3 travellers': '৩ জন ভ্রমণকারী',
  '4+ travellers': '৪+ জন ভ্রমণকারী',

  // Catalog Page
  'Your next story starts here': 'আপনার পরের গল্প এখান থেকেই শুরু',
  'Find your kind of': 'আপনার পছন্দের',
  'away.': 'ভ্রমণ খুঁজুন।',
  'From a one-day food crawl to a four-day cloud chase. Filter by mood, place, or simply follow your curiosity.':
    'এক দিনের খাবার ভ্রমণ থেকে চার দিনের মেঘছোঁয়া অভিযান—পছন্দ, জায়গা বা কৌতূহল অনুযায়ী খুঁজে নিন।',
  'Search tours': 'ট্যুর খুঁজুন',
  'Search tours...': 'ট্যুর খুঁজুন...',
  'Trip style': 'ভ্রমণের ধরন',
  'All trip styles': 'সব ধরনের ভ্রমণ',
  'Mountains': 'পাহাড়',
  'Beach': 'সমুদ্রসৈকত',
  'Green and wild': 'সবুজ ও বন্য প্রকৃতি',
  'Duration': 'সময়কাল',
  'Any duration': 'যেকোনো সময়কাল',
  '1-2 days': '১–২ দিন',
  '3-4 days': '৩–৪ দিন',
  'Custom duration': 'নিজের মতো সময়কাল',
  'Min days': 'সর্বনিম্ন দিন',
  'Max days': 'সর্বোচ্চ দিন',
  'Sort by': 'সাজান',
  'Sort: Recommended': 'সাজান: প্রস্তাবিত',
  'Price: low to high': 'দাম: কম থেকে বেশি',
  'Duration: shortest first': 'সময়কাল: কম থেকে বেশি',
  'Newest': 'নতুনগুলো আগে',
  'stories': 'টি গল্প',
  'Reset filters': 'ফিল্টার মুছুন',
  'No matching tours. Try another destination or trip style.':
    'কোনো ট্যুর পাওয়া যায়নি। অন্য কোনো গন্তব্য বা ভ্রমণের ধরন চেষ্টা করুন।',
  'Show all tours': 'সব ট্যুর দেখুন',

  // Tours & Cards
  'Sajek, Slow & High': 'সাজেক, ধীরে ও উঁচুতে',
  'Saint Martin Blue': 'সেন্ট মার্টিন নীল',
  'Sylhet Tea Trails': 'সিলেটের চা-বাগানের পথ',
  'Most loved': 'সবচেয়ে প্রিয়',
  'Beach days': 'সমুদ্রের দিন',
  'Fresh pick': 'নতুন পছন্দ',
  'Clouds, quiet trails, and a little more time to take it all in.':
    'মেঘ, নিরিবিলি পথ আর সবকিছু উপভোগ করার একটু বেশি সময়।',
  'Salt air, clear water, and slow afternoons at the edge of the map.':
    'লবণাক্ত বাতাস, স্বচ্ছ জল আর মানচিত্রের প্রান্তে ধীর দুপুর।',
  'Tea gardens, river bends, and the greenest kind of reset.':
    'চা-বাগান, নদীর বাঁক আর সবুজে ভরা এক নতুন শুরু।',
  'See the story ↗': 'গল্পটি দেখুন ↗',
  'Book tour': 'ট্যুর বুক করুন',
  'seats left': 'টি আসন বাকি',
  'Save': 'সংরক্ষণ করুন',
  'days': 'দিন',
  'nights': 'রাত',
  'easy': 'সহজ',
  'moderate': 'মাঝারি',
  'No upcoming departures': 'শিগগিরই কোনো যাত্রার তারিখ নেই',
  'Location': 'অবস্থান',
  'Loading tours…': 'ট্যুর লোড হচ্ছে…',
  'Loading tour…': 'ট্যুর লোড হচ্ছে…',
  'Tour not found': 'ট্যুরটি পাওয়া যায়নি',
  'This tour may no longer be available.':
    'এই ট্যুরটি হয়তো আর উপলভ্য নেই।',
  'Browse tours': 'ট্যুর দেখুন',
  'Could not load this tour': 'ট্যুরটি লোড করা যায়নি',
  'Back to tours': 'ট্যুরে ফিরে যান',

  // Tour Detail & Gallery
  '← Back to tours': '← সব ট্যুরে ফিরুন',
  'From': 'শুরু',
  'per person': 'প্রতি জন',
  'Next departure:': 'পরবর্তী যাত্রা:',
  'Book This Tour': 'এই ট্যুর বুক করুন',
  'Create Custom Tour Plan': 'কাস্টম ট্যুর পরিকল্পনা করুন',
  'Highlights': 'বিশেষ আকর্ষণ',
  'Sunrise over the ridges of Sajek': 'সাজেকের পাহাড়চূড়ায় সূর্যোদয়',
  'Fishing boats off Saint Martin': 'সেন্ট মার্টিনের সাগরে মাছ ধরার নৌকা',
  'Tea gardens at Malini Chora': 'মালনীছড়া চা-বাগান',
  'Previous photo': 'আগের ছবি',
  'Next photo': 'পরের ছবি',

  // Tour Guide & Day by Day
  'Trip overview': 'ভ্রমণের সংক্ষিপ্ত বিবরণ',
  'About this tour': 'এই ট্যুর সম্পর্কে',
  'Follow the ridgelines of Sajek with a local guide. Leave time between walks for the mist to clear. Cooler, drier months suit trail walks. Pack shoes with a good grip and a light layer.':
    'স্থানীয় গাইডের সাথে সাজেকের পাহাড়ি পথ ধরে হাঁটুন। কুয়াশা কাটার জন্য প্রতিটি হাঁটার মাঝে পর্যাপ্ত সময় রাখা হয়েছে। শীতল ও শুষ্ক মৌসুম ট্রেইল হাঁটার জন্য দারুণ। ভালো গ্রিপযুক্ত জুতা ও হালকা গরম কাপড় সঙ্গে নিন।',
  'Cross by ferry and explore the western shore on foot. Look for coral from the boat and watch the sunset over the island. Check seasonal sailing permissions before departure and bring sun protection.':
    'ফেরিতে সাগর পাড়ি দিয়ে হেঁটে ঘুরে দেখুন পশ্চিম সৈকত। নৌকা থেকে প্রবাল দেখুন আর দ্বীপের ওপর সূর্যাস্ত উপভোগ করুন। যাত্রার আগে মৌসুমি জাহাজ চলাচলের অনুমতি নিশ্চিত করুন এবং রোদ থেকে সুরক্ষার সামগ্রী সঙ্গে নিন।',
  'Walk the tea gardens and follow the bends of the river on this short break from Dhaka. The gardens are especially green during the rains. Bring a rain shell and walking shoes.':
    'ঢাকা থেকে ছোট্ট এই ছুটিতে চা-বাগানে হাঁটুন আর নদীর বাঁক ধরে ঘুরে বেড়ান। বর্ষায় বাগানগুলো আরও সবুজ হয়ে ওঠে। সঙ্গে রেইনকোট ও হাঁটার উপযোগী জুতা রাখুন।',
  'Meet at': 'সাক্ষাতের স্থান',
  'Dhanmondi, Dhaka': 'ধানমন্ডি, ঢাকা',
  "Kolatoli, Cox's Bazar": 'কলাতলী, কক্সবাজার',
  'Kamalapur, Dhaka': 'কমলাপুর, ঢাকা',
  'Group size': 'দলের আকার',
  'Up to': 'সর্বোচ্চ',
  'Travel dates': 'ভ্রমণের তারিখ',
  'Your route': 'আপনার ভ্রমণসূচি',
  'Day by day': 'দিনভিত্তিক পরিকল্পনা',
  'Expand all days': 'সব দিন খুলুন',
  'Collapse extras': 'অতিরিক্তগুলো বন্ধ করুন',
  'DAY 01': 'দিন ০১',
  'DAY 02': 'দিন ০২',
  'DAY 03': 'দিন ০৩',
  'Arrive softly': 'ধীরে ধীরে পৌঁছানো',
  'Meet the crew, settle in, and watch the landscape change.':
    'সঙ্গীদের সাথে পরিচিত হোন, বিশ্রাম নিন আর চারপাশের প্রকৃতির বদল দেখুন।',
  'Go a little further': 'আরেকটু গভীরে যাওয়া',
  'A guided trail, an unhurried afternoon, and a sunset without a filter.':
    'গাইডের সাথে পাহাড়ি ট্রেইল, অলস বিকেল আর একদম খাঁটি সূর্যাস্ত।',
  'Take the long way home': 'গল্প নিয়ে ঘরে ফেরা',
  'One last walk, one last cup of tea, and a pocket full of stories.':
    'শেষ আরেকটি হাঁটা, এক কাপ গরম চা আর পকেটভর্তি স্মৃতি।',
  'Meet the sea': 'সমুদ্রের সাথে দেখা',
  'Arrive on the island, check in, and walk the western shore.':
    'দ্বীপে পৌঁছান, চেক-ইন করুন আর পশ্চিম সৈকত ধরে হাঁটুন।',
  'Blue all day': 'সারাদিন নীল জলে',
  'Boat time, coral views, and a sunset seafood dinner.':
    'নৌকা ভ্রমণ, প্রবাল দর্শন আর সূর্যাস্তে সামুদ্রিক খাবারের নৈশভোজ।',
  'One last tide': 'শেষ ঢেউয়ের ছোঁয়া',
  'A quiet breakfast before the long way home.':
    'ফেরার আগে নিরিবিলি সকালের নাশতা।',
  'Into the green': 'সবুজের মাঝে প্রবেশ',
  'A gentle ride north, tea garden walks, and a local lunch.':
    'উত্তরের পথে আরামদায়ক যাত্রা, চা-বাগানে হাঁটা আর স্থানীয় মধ্যাহ্নভোজ।',
  'River light': 'নদীর আলোর সকাল',
  'Morning by the water and a relaxed return to Dhaka.':
    'নদীর পাড়ে শান্ত সকাল আর আরামদায়কভাবে ঢাকায় ফেরা।',
  'Scenic arrival': 'মনোরম আগমন',
  'Slow explorer': 'ধীরগতির অন্বেষণ',
  'Easy return': 'সহজ প্রত্যাবর্তন',
  'Island crossing': 'দ্বীপ যাত্রা',
  'Ocean & coral': 'সমুদ্র ও প্রবাল',
  'Calm farewell': 'শান্ত বিদায়',
  'Green escape': 'সবুজের অবকাশ',
  'River & return': 'নদী ও ফেরা',
  'Balanced pace': 'স্বাভাবিক গতি',
  'Morning': 'সকাল',
  'Afternoon': 'বিকেল',
  'Evening': 'সন্ধ্যা',
  'Night': 'রাত',
  'Sunrise': 'সূর্যোদয়',
  'Midday': 'দুপুর',
  'Sunset': 'সূর্যাস্ত',
  'Group meetup and scenic hill climb toward Ruilui Para.':
    'দলের সবার সাথে দেখা এবং মনোরম পাহাড়ি পথে রুইলুই পাড়ার উদ্দেশ্যে যাত্রা।',
  'Check into wooden ridge cottages and stretch out with hill tea.':
    'পাহাড়চূড়ার কাঠের কটেজে চেক-ইন এবং পাহাড়ি চায়ের সাথে বিশ্রাম।',
  'Golden hour at Konglak viewpoints followed by a warm local dinner.':
    'কংলাক ভিউপয়েন্টে সোনালি বিকেল এবং শেষে উষ্ণ স্থানীয় নৈশভোজ।',
  'Keep a light jacket in your daypack—temperatures drop quickly after sunset on the ridge.':
    'হালকা একটি জ্যাকেট সাথে রাখুন—সূর্যাস্তের পর পাহাড়চূড়ায় দ্রুত ঠান্ডা পড়ে।',
  'Watch low valley clouds drift below the hills right from the veranda.':
    'বারান্দা থেকেই উপত্যকার নিচে ভেসে যাওয়া মেঘের খেলা দেখুন।',
  'Guided village ridge walk with stops at local bamboo craft stalls.':
    'স্থানীয় গাইডের সাথে পাহাড়ি পাড়া ঘুরে দেখা ও বাঁশের হস্তশিল্পের দোকানে বিরতি।',
  'Unhurried golden-hour viewpoint session and stargazing at night.':
    'তাড়াহুড়ো ছাড়া সূর্যাস্ত উপভোগ এবং রাতে তারা ভরা আকাশ দেখা।',
  'Wear closed-toe shoes with decent grip for morning dew along the hillside footpaths.':
    'সকালের শিশিরভেজা পাহাড়ি পথে হাঁটার জন্য ভালো গ্রিপওয়ালা জুতা পরুন।',
  'One last misty morning walk and fresh breakfast overlooking the valley.':
    'কুয়াশাচ্ছন্ন সকালে শেষ হাঁটা এবং উপত্যকার দিকে তাকিয়ে সকালের নাশতা।',
  'Leisurely descent with a scenic river-bridge photo stop.':
    'ধীরে ধীরে পাহাড় থেকে নামা এবং নদীর সেতুতে ছবির বিরতি।',
  'Comfortable transfer back to Dhaka with memories packed.':
    'অসংখ্য স্মৃতি নিয়ে আরামদায়কভাবে ঢাকায় ফিরে আসা।',
  'Charge your phone overnight—morning mist views are the best photo window of the trip.':
    'রাতেই ফোন চার্জ করে রাখুন—সকালের কুয়াশার দৃশ্যই এই ভ্রমণের সেরা ছবির মুহূর্ত।',
  'Board the island ferry and watch the water turn deep turquoise.':
    'দ্বীপের ফেরিতে উঠুন আর পানির রঙ গাঢ় ফিরোজা হতে দেখুন।',
  'Island transfer, seaside check-in, and barefoot walk along the western beach.':
    'দ্বীপে পৌঁছানো, সমুদ্রতীরের রিসোর্টে চেক-ইন এবং পশ্চিম সৈকতে খালি পায়ে হাঁটা।',
  'Sunset breeze by the shore and relaxed first evening under the palms.':
    'সৈকতে সূর্যাস্তের হাওয়া আর নারিকেল গাছের নিচে শান্ত প্রথম সন্ধ্যা।',
  'Keep sunscreen, sunglasses, and a light scarf handy on the upper ferry deck.':
    'ফেরির উপরের ডেকে সানস্ক্রিন, সানগ্লাস ও হালকা ওড়না বা স্কার্ফ হাতের কাছে রাখুন।',
  'Boat outing toward Chera Dwip with clear-water coral spotting.':
    'ছেঁড়া দ্বীপের দিকে নৌকা ভ্রমণ এবং স্বচ্ছ পানিতে প্রবাল দর্শন।',
  'Swim, snorkel, or lounge in shaded coastal spots at your own pace.':
    'নিজের ছন্দে সাঁতার কাটুন, স্নরকেলিং করুন বা ছায়াঘেরা সৈকতে বিশ্রাম নিন।',
  'Fresh grilled seafood dinner by the water as the tide rolls in.':
    'জোয়ারের শব্দের পাশে তাজা গ্রিলড সামুদ্রিক খাবারের নৈশভোজ।',
  'Carry a dry bag for your phone and reef-safe sunscreen to protect the island coral.':
    'ফোনের জন্য ড্রাই ব্যাগ এবং দ্বীপের প্রবাল রক্ষায় নিরাপদ সানস্ক্রিন ব্যবহার করুন।',
  'Quiet sunrise stroll along the tide line and relaxed island breakfast.':
    'ঢেউয়ের পাড় ধরে সূর্যোদয়ের শান্ত হাঁটা ও দ্বীপে সকালের নাশতা।',
  'Collect local shells/spices before boarding the afternoon return ferry.':
    'বিকেলের ফিরতি ফেরিতে ওঠার আগে স্থানীয় মশলা ও স্মারক সংগ্রহ।',
  'Smooth mainland arrival and onward connection home.':
    'স্বচ্ছন্দে মূল ভূখণ্ডে ফেরা এবং বাড়ির পথে যাত্রা।',
  'Keep your ferry ticket handy in an outer pocket for quick pier boarding.':
    'ঘাটে দ্রুত ওঠার জন্য ফেরির টিকিট ব্যাগের বাইরের পকেটে রাখুন।',
  'Relaxed AC drive north from Dhaka into rolling emerald hills.':
    'ঢাকা থেকে এসি গাড়িতে আরামদায়কভাবে সবুজ পাহাড়ের পথে যাত্রা।',
  'Guided walk through terraced tea gardens and local village trails.':
    'গাইডের সাথে ধাপে ধাপে সাজানো চা-বাগান ও গ্রামীণ পথে হাঁটা।',
  'Check into the guesthouse and enjoy classic seven-layer tea.':
    'গেস্টহাউসে চেক-ইন এবং সিলেটের ঐতিহ্যবাহী সাত রঙের চা উপভোগ।',
  'Pack a compact rain shell or umbrella—Sylhet showers pass fast and leave the hills glowing.':
    'ছোট ছাতা বা রেইনকোট রাখুন—সিলেটের বৃষ্টি দ্রুত থেমে পাহাড়কে আরও সজীব করে তোলে।',
  'Early riverside boat glide and fresh local breakfast by the water.':
    'ভোরে নদীতে নৌকা ভ্রমণ এবং নদীর পাড়ে তাজা স্থানীয় নাশতা।',
  'Final scenic lookout stop and spice-market browse.':
    'শেষ একটি মনোরম ভিউপয়েন্ট বিরতি এবং স্থানীয় বাজার ঘুরে দেখা।',
  'Comfortable return drive to Dhaka arriving refreshed.':
    'সতেজ মন নিয়ে আরামদায়কভাবে ঢাকায় ফিরে আসা।',
  'Quick-dry sandals or walking shoes make riverside stops effortless.':
    'দ্রুত শুকায় এমন স্যান্ডেল বা হাঁটার জুতা নদীর পাড়ের বিরতিগুলো সহজ করে দেবে।',
  'Travel': 'যাত্রা',
  'Overnight': 'রাত্রিযাপন',
  'Overnight stay': 'রাত্রিযাপন',
  'Meals': 'খাবার',
  'Package meals': 'প্যাকেজ খাবার',
  'Meals included': 'খাবার অন্তর্ভুক্ত',
  'Stop': 'গন্তব্য',
  'Ostad tip:': 'ওস্তাদের পরামর্শ:',
  'Full day guide ↗': 'পুরো দিনের গাইড ↗',
  'Quick view ↗': 'দ্রুত দেখুন ↗',
  'Transport': 'যাতায়াত',
  'Stay': 'থাকা',
  'Activities & services': 'কার্যক্রম ও সেবা',
  'What’s included': 'যা যা অন্তর্ভুক্ত',
  'What’s not included': 'যা অন্তর্ভুক্ত নয়',
  'Budget separately for these extras.':
    'এই অতিরিক্ত খরচগুলোর জন্য আলাদা বাজেট রাখুন।',
  'Transport from Dhaka': 'ঢাকা থেকে যাতায়াত',
  'Accommodation': 'থাকার ব্যবস্থা',
  'Breakfast and dinner': 'সকালের নাশতা ও রাতের খাবার',
  'Local guide': 'স্থানীয় গাইড',
  'Personal shopping': 'ব্যক্তিগত কেনাকাটা',
  'Travel insurance': 'ভ্রমণ বীমা',
  'Ferry tickets': 'ফেরির টিকিট',
  'Island accommodation': 'দ্বীপে থাকার ব্যবস্থা',
  'Breakfast': 'সকালের নাশতা',
  'Island transfers': 'দ্বীপের অভ্যন্তরীণ যাতায়াত',
  'Lunch and dinner': 'দুপুর ও রাতের খাবার',
  'Personal expenses': 'ব্যক্তিগত খরচ',
  'AC transport': 'এসি পরিবহন',
  'Guesthouse': 'গেস্টহাউস',
  'Tea garden guide': 'চা-বাগান গাইড',
  'Lunch': 'দুপুরের খাবার',
  'How the day flows': 'দিনটি যেভাবে কাটবে',
  'Day & night schedule': 'দিন ও রাতের পরিকল্পনা',
  'Meeting point': 'সাক্ষাতের স্থান',
  'Local Ostad tip': 'স্থানীয় ওস্তাদের পরামর্শ',
  '← Prev day': '← আগের দিন',
  'Next day →': 'পরের দিন →',
  'Day': 'দিন',
  'of': 'এর মধ্যে',
  'Reserve this tour ↓': 'এই ট্যুর বুক করুন ↓',
  'Close day details': 'বিস্তারিত বন্ধ করুন',

  // Booking Flow
  'Details': 'বিস্তারিত',
  'Review': 'পর্যালোচনা',
  'Payment': 'পেমেন্ট',
  'Reserve your story': 'আপনার ভ্রমণ বুক করুন',
  'Choose your group size and enter your lead contact details. Your seats will be held for 15 minutes at the next step.':
    'দলের আকার ও যোগাযোগকারীর তথ্য দিন। পরের ধাপে আপনার আসন ১৫ মিনিটের জন্য ধরে রাখা হবে।',
  'Contact name': 'যোগাযোগকারীর নাম',
  'adult': 'প্রাপ্তবয়স্ক',
  'child': 'শিশু',
  'infant': 'শিশু (২ বছরের কম)',
  'Free': 'বিনামূল্যে',
  'total': 'মোট',
  'Review booking': 'বুকিং পর্যালোচনা',
  'Check the details': 'বিস্তারিত যাচাই করুন',
  'adults': 'জন প্রাপ্তবয়স্ক',
  'children': 'জন শিশু',
  'Server total will be confirmed when the hold is created.':
    'হোল্ড তৈরি হলে সার্ভার মোট মূল্য নিশ্চিত করবে।',
  'Back': 'পেছনে',
  'Hold seats for 15 minutes': '১৫ মিনিটের জন্য আসন ধরে রাখুন',
  'Holding seats...': 'আসন ধরে রাখা হচ্ছে...',
  'At least 1 adult is required to reserve a tour.':
    'ট্যুর বুক করতে কমপক্ষে ১ জন প্রাপ্তবয়স্ক প্রয়োজন।',
  'At least 1 adult required': 'কমপক্ষে ১ জন প্রাপ্তবয়স্ক প্রয়োজন',
  'Min 1 required': 'কমপক্ষে ১ প্রয়োজন',
  'Max 50 per booking': 'প্রতি বুকিংয়ে সর্বোচ্চ ৫০ জন',
  'A booking can include at most 50 travellers.':
    'একটি বুকিংয়ে সর্বোচ্চ ৫০ জন ভ্রমণকারী থাকতে পারবেন।',
  'Enter a valid contact name, email, and mobile number.':
    'সঠিক যোগাযোগকারীর নাম, ইমেইল ও মোবাইল নম্বর লিখুন।',
  'Your seats were held, but this browser could not save checkout details. Enable session storage and try again.':
    'আপনার আসন সংরক্ষিত হয়েছে, কিন্তু এই ব্রাউজারে চেকআউটের তথ্য সংরক্ষণ করা যায়নি। সেশন স্টোরেজ চালু করে আবার চেষ্টা করুন।',
  'We could not create your seat hold. Please try again.':
    'আপনার আসন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
  'request a private group plan': 'প্রাইভেট গ্রুপ প্ল্যানের অনুরোধ করুন',

  // Checkout & Payment
  'Booking': 'বুকিং',
  'Almost there.': 'প্রায় হয়ে এসেছে।',
  'Your seats are held for 15 minutes. Review the total, then continue securely with SSLCommerz.':
    'আপনার আসন ১৫ মিনিটের জন্য ধরে রাখা হয়েছে। মোট পরিমাণ যাচাই করে SSLCommerz-এর মাধ্যমে নিরাপদে পেমেন্ট করুন।',
  'Total': 'মোট',
  'Final total is revalidated by the backend before payment.':
    'পেমেন্টের আগে সার্ভার থেকে চূড়ান্ত মোট মূল্য পুনরায় যাচাই করা হয়।',
  'Traveller names': 'ভ্রমণকারীদের নাম',
  'Enter the name for each traveller as it appears on their ID.':
    'প্রতিটি ভ্রমণকারীর পরিচয়পত্রে থাকা নাম লিখুন।',
  'name': 'নাম',
  'Enter each traveller’s name before continuing to payment.':
    'পেমেন্টে যাওয়ার আগে প্রত্যেক ভ্রমণকারীর নাম লিখুন।',
  'Your seat hold could not be restored. Please start the booking again.':
    'আসন সংরক্ষণ পুনরুদ্ধার করা যায়নি। বুকিংটি আবার শুরু করুন।',
  'Starting secure checkout...': 'নিরাপদ চেকআউট শুরু হচ্ছে...',
  'Pay with SSLCommerz': 'SSLCommerz দিয়ে পেমেন্ট করুন',
  'Could not start SSLCommerz checkout. Please try again.':
    'SSLCommerz চেকআউট শুরু করা যায়নি। আবার চেষ্টা করুন।',
  'Payment safety': 'পেমেন্টের নিরাপত্তা',
  'Card details are entered on SSLCommerz Hosted Checkout. Tour Ostad does not store card number, CVV, PIN, or OTP.':
    'কার্ডের তথ্য শুধুমাত্র SSLCommerz Hosted Checkout-এ দেওয়া হয়। Tour Ostad কখনোই কার্ড নম্বর, CVV, PIN বা OTP সংরক্ষণ করে না।',
  'Seat hold': 'আসন সংরক্ষণ',
  'Hold expires at the server-provided time. If it expires, return to the departure picker and start again.':
    'সার্ভার-নির্ধারিত সময়ের পর আসন সংরক্ষণ শেষ হয়ে যাবে। সময় শেষ হলে আবার ট্যুর নির্বাচন করে শুরু করুন।',
  'Payment status': 'পেমেন্টের অবস্থা',
  'SSLCommerz checkout started.': 'SSLCommerz চেকআউট শুরু হয়েছে।',
  'Complete payment with SSLCommerz.': 'SSLCommerz-এর মাধ্যমে পেমেন্ট সম্পন্ন করুন।',
  'All Tour Ostad payments are processed securely through SSLCommerz Hosted Checkout.':
    'Tour Ostad-এর সকল পেমেন্ট SSLCommerz Hosted Checkout-এর মাধ্যমে নিরাপদে সম্পন্ন হয়।',
  'SSLCommerz Pending': 'SSLCommerz অপেক্ষমাণ',
  'Card, mobile banking, and net banking details are entered only on SSLCommerz Hosted Checkout.':
    'কার্ড, মোবাইল ব্যাংকিং এবং নেট ব্যাংকিং তথ্য শুধুমাত্র SSLCommerz Hosted Checkout-এ দেওয়া হয়।',
  'Back to account': 'অ্যাকাউন্টে ফিরুন',

  // Contact Page
  'We are listening': 'আমরা শুনছি',
  'Let us plan a good one.': 'চলুন, ভালো একটি ভ্রমণ পরিকল্পনা করি।',
  'Questions about a tour, a group trip, or just where to start? Tell us what is on your mind.':
    'ট্যুর, দলীয় ভ্রমণ বা কোথা থেকে শুরু করবেন—যেকোনো প্রশ্ন আমাদের জানান।',
  'Your name': 'আপনার নাম',
  'e.g. Sifat Rahman': 'যেমন: সিফাত রহমান',
  'Email address': 'ইমেইল ঠিকানা',
  'Topic': 'বিষয়',
  'Choose a topic': 'বিষয় বেছে নিন',
  'A tour question': 'ট্যুর সম্পর্কিত প্রশ্ন',
  'Booking support': 'বুকিং সহায়তা',
  'Custom tour': 'কাস্টম ট্যুর',
  'Mobile number': 'মোবাইল নম্বর',
  'Your note': 'আপনার বার্তা',
  'Tell us a little more...': 'আরও কিছু বিস্তারিত লিখুন...',
  'Message sent - we will be in touch.':
    'বার্তা পাঠানো হয়েছে—আমরা আপনার সাথে যোগাযোগ করব।',
  'Send message': 'বার্তা পাঠান',
  'Create your custom tour plan': 'আপনার নিজের মতো ট্যুর সাজান',
  'Tell us where you want to go, your travel dates and the size of your group.':
    'কোথায় যেতে চান, ভ্রমণের তারিখ এবং দলের সদস্য সংখ্যা আমাদের জানান।',
  'Plan custom tour': 'কাস্টম ট্যুর পরিকল্পনা করুন',

  // Custom Tour Planner
  'Made for your group': 'আপনার দলের জন্য তৈরি',
  'Plan a custom tour': 'কাস্টম ট্যুর পরিকল্পনা করুন',
  'Share your dates and budget. Fields marked * are required.':
    'আপনার তারিখ ও বাজেট জানান। * চিহ্নিত ঘরগুলো অবশ্যই পূরণ করতে হবে।',
  'Contact details': 'যোগাযোগের তথ্য',
  'Full name *': 'পুরো নাম *',
  'Email *': 'ইমেইল *',
  'Mobile number *': 'মোবাইল নম্বর *',
  'WhatsApp': 'হোয়াটসঅ্যাপ',
  'Destination & dates': 'গন্তব্য ও তারিখ',
  'Preferred destination *': 'পছন্দের গন্তব্য *',
  'Other destinations': 'অন্যান্য গন্তব্য',
  'Start date *': 'শুরুর তারিখ *',
  'End date *': 'শেষের তারিখ *',
  'Flexible dates': 'তারিখে নমনীয়তা আছে',
  'Travellers & budget': 'ভ্রমণকারী ও বাজেট',
  'Adults *': 'প্রাপ্তবয়স্ক *',
  'Children': 'শিশু',
  'Infants': 'শিশু (২ বছরের কম)',
  'Group type': 'দলের ধরন',
  'Estimated budget (BDT) *': 'আনুমানিক বাজেট (টাকা) *',
  'Budget applies to': 'বাজেটের হিসাব',
  'Personal preferences': 'ব্যক্তিগত পছন্দ',
  'Activities': 'কার্যক্রম',
  'Food preferences': 'খাবারের পছন্দ',
  'Special requirements': 'বিশেষ প্রয়োজনীয়তা',
  'Travel notes': 'ভ্রমণ নোট',
  'Sending…': 'পাঠানো হচ্ছে…',
  'Submit Custom Tour Request': 'কাস্টম ট্যুর অনুরোধ পাঠান',
  'Could not save your request. Please try again.':
    'আপনার অনুরোধ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
  'Adventure': 'অ্যাডভেঞ্চার',
  'Nature & Relaxation': 'প্রকৃতি ও বিশ্রাম',
  'Historical & Cultural': 'ঐতিহাসিক ও সাংস্কৃতিক',
  'Beach & Island': 'সমুদ্রসৈকত ও দ্বীপ',
  'Family Tour': 'পারিবারিক ভ্রমণ',
  'Honeymoon': 'হানিমুন',
  'Group Tour': 'গ্রুপ ট্যুর',
  'Other': 'অন্যান্য',
  'Solo': 'একক',
  'Couple': 'দম্পতি',
  'Family': 'পরিবার',
  'Friends': 'বন্ধুবান্ধব',
  'Corporate': 'কর্পোরেট',
  'Per person': 'প্রতি জন',
  'Total group': 'পুরো দল',
  'Budget': 'বাজেট',
  'Standard': 'স্ট্যান্ডার্ড',
  'Premium': 'প্রিমিয়াম',
  'Luxury': 'লাক্সারি',
  'Bus': 'বাস',
  'Train': 'ট্রেন',
  'Flight': 'বিমান',
  'Private Vehicle': 'প্রাইভেট গাড়ি',
  'No Preference': 'নির্দিষ্ট পছন্দ নেই',
  'e.g. you@example.com': 'যেমন: you@example.com',
  'e.g. +8801712345678': 'যেমন: +8801712345678',
  'e.g. +8801712345678 (optional)': 'যেমন: +8801712345678 (ঐচ্ছিক)',
  'e.g. Sajek Valley, Bandarban': 'যেমন: সাজেক ভ্যালি, বান্দরবান',
  'e.g. Rangamati, Khagrachari': 'যেমন: রাঙামাটি, খাগড়াছড়ি',
  'e.g. 25000': 'যেমন: ২৫০০০',
  'e.g. Trekking, boat ride, local food walk...':
    'যেমন: ট্রেকিং, নৌকা ভ্রমণ, স্থানীয় খাবার...',
  'e.g. Halal, vegetarian, seafood...': 'যেমন: হালাল, নিরামিষ, সামুদ্রিক খাবার...',
  'e.g. Senior-friendly pace, kid-friendly stay...':
    'যেমন: বয়স্কদের উপযোগী গতি, শিশুবান্ধব রিসোর্ট...',
  'e.g. Celebrating an anniversary, prefer morning travel...':
    'যেমন: বিবাহবার্ষিকী উদযাপন, সকালের যাত্রা পছন্দ...',
  'Who should we reach out to with your custom itinerary?':
    'আপনার কাস্টম ভ্রমণসূচি পাঠানোর জন্য কার সাথে যোগাযোগ করব?',
  'Where do you want to go and when?': 'কোথায় এবং কখন যেতে চান?',
  'Tell us your group size and comfort level.':
    'আপনার দলের সদস্য সংখ্যা ও বাজেটের ধারণা দিন।',
  'Optional details that make your trip feel personal.':
    'ঐচ্ছিক তথ্য যা আপনার ভ্রমণকে আরও ব্যক্তিগত করে তুলবে।',
  'My travel dates are flexible (+/- 2–3 days)':
    'আমার ভ্রমণের তারিখে ২–৩ দিন নমনীয়তা আছে',
  'No payment needed now — our trip planner replies within 24 hours.':
    'এখন কোনো পেমেন্ট লাগবে না — আমাদের ট্রিপ প্ল্যানার ২৪ ঘণ্টার মধ্যে যোগাযোগ করবেন।',
  'Your trip snapshot': 'আপনার ভ্রমণের সারসংক্ষেপ',
  'Not chosen yet': 'এখনো নির্বাচিত হয়নি',
  'Pick dates': 'তারিখ বেছে নিন',
  'How custom planning works': 'কাস্টম পরিকল্পনা যেভাবে কাজ করে',
  'Share your dream route, dates, and group size.':
    'আপনার পছন্দের গন্তব্য, তারিখ ও দলের সংখ্যা জানান।',
  'Get a tailored itinerary & transparent BDT quote.':
    'পছন্দমতো ভ্রমণসূচি ও স্বচ্ছ খরচের হিসাব পান।',
  'Confirm & book securely via SSLCommerz.':
    'নিশ্চিত করে SSLCommerz-এর মাধ্যমে নিরাপদে বুক করুন।',
  'Plan another custom tour': 'আরেকটি কাস্টম ট্যুর পরিকল্পনা করুন',
  'Browse ready-made tours': 'তৈরি ট্যুরগুলো দেখুন',
  'Destination': 'গন্তব্য',
  'Dates': 'তারিখ',
  'Group': 'দল',
  'Budget estimate': 'আনুমানিক বাজেট',

  // Footer
  'Ready for your next Bangladesh story?':
    'আপনার পরের বাংলাদেশ ভ্রমণের জন্য প্রস্তুত?',
  'Join a small-group departure or build a private itinerary tailored around your dates.':
    'ছোট দলের যাত্রায় যোগ দিন অথবা আপনার তারিখ অনুযায়ী নিজস্ব ভ্রমণসূচি তৈরি করুন।',
  'Explore tours ↗': 'সব ট্যুর দেখুন ↗',
  'Explore': 'ঘুরে দেখুন',
  'Support & trips': 'সহায়তা ও ভ্রমণ',
  'Find my booking': 'বুকিং খুঁজুন',
  'My bookings': 'আমার বুকিং',
  'Dhaka, Bangladesh': 'ঢাকা, বাংলাদেশ',
  'Loading company contact details…': 'কোম্পানির যোগাযোগের তথ্য লোড হচ্ছে…',
  'Support contact details are unavailable.':
    'সহায়তার যোগাযোগের তথ্য পাওয়া যাচ্ছে না।',
  'Go a little further. Come back with a story.':
    'আরেকটু দূরে চলুন। গল্প নিয়ে ফিরুন।',
  'New routes, soft launches, and travel notes. No noise.':
    'নতুন গন্তব্য, সফট লঞ্চ আর ভ্রমণের খবর জানুন। কোনো বাড়তি ঝামেলা নয়।',
  'Your email address': 'আপনার ইমেইল ঠিকানা',
  'Please enter a valid email address.':
    'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।',
  "You're on the list! Watch your inbox for our next soft launch.":
    'আপনি যুক্ত হয়েছেন! আমাদের পরবর্তী নতুন ভ্রমণের খবরের জন্য ইনবক্স দেখুন।',
  'No spam. Unsubscribe anytime.': 'কোনো স্প্যাম নয়। যেকোনো সময় আনসাবস্ক্রাইব করুন।',
  'Secured by SSLCommerz': 'SSLCommerz দ্বারা সুরক্ষিত',
  'Transparent BDT pricing': 'স্বচ্ছ টাকা (BDT) মূল্য',
  'Back to top ↑': 'উপরে ফিরুন ↑',
  'Made for curious people in Bangladesh ✦':
    'বাংলাদেশের কৌতূহলী ভ্রমণপ্রেমীদের জন্য ✦',

  // Checkout Enhancements
  'Total payable': 'মোট প্রদেয়',
  'Held for 15 min': '১৫ মিনিটের জন্য সংরক্ষিত',
  'Seat hold timer': 'আসন সংরক্ষণ সময়',
  'Complete checkout before the timer expires to keep your reserved seats.':
    'আপনার সংরক্ষিত আসন নিশ্চিত রাখতে সময় শেষ হওয়ার আগেই পেমেন্ট সম্পন্ন করুন।',
  'Cards · Mobile Banking · Net Banking via SSLCommerz':
    'কার্ড · মোবাইল ব্যাংকিং · নেট ব্যাংকিং (SSLCommerz)',
  'Included in this trip': 'এই ভ্রমণে যা থাকছে',
  'Edit group size': 'দলের সংখ্যা পরিবর্তন করুন',
  'No card, CVV, PIN, or OTP is ever stored by Tour Ostad.':
    'Tour Ostad কখনোই কার্ড, CVV, PIN বা OTP সংরক্ষণ করে না।',
  'Encrypted SSLCommerz Hosted Checkout redirect.':
    'এনক্রিপ্টেড SSLCommerz Hosted Checkout-এর মাধ্যমে নিরাপদ পেমেন্ট।',
  'Booking confirms automatically after server verification.':
    'সার্ভার যাচাইয়ের পর বুকিং স্বয়ংক্রিয়ভাবে নিশ্চিত হয়।',
  'Adult': 'প্রাপ্তবয়স্ক',
  'Adults': 'জন প্রাপ্তবয়স্ক',
  'Child': 'শিশু',
  'Infant': 'শিশু (২ বছরের কম)',

  // FAQ, Terms, Account, Bookings, Guest Lookup, Auth Recovery, 404
  'Good questions': 'গুরুত্বপূর্ণ প্রশ্নোত্তর',
  'Before you go.': 'যাত্রার আগে জেনে নিন।',
  'Everything you need to feel ready for the road.':
    'ভ্রমণের জন্য প্রস্তুত হতে যা জানা প্রয়োজন।',
  'What is included in a Tour Ostad trip?':
    'Tour Ostad-এর ট্যুরে কী কী অন্তর্ভুক্ত থাকে?',
  'Can I book as a guest?': 'আমি কি অ্যাকাউন্ট ছাড়াই গেস্ট হিসেবে বুক করতে পারি?',
  'How does payment work?': 'পেমেন্ট কীভাবে সম্পন্ন হয়?',
  'What happens if I need to cancel?': 'বুকিং বাতিল করতে হলে কী হবে?',
  'How do I change participant details?':
    'ভ্রমণকারীর তথ্য কীভাবে পরিবর্তন করব?',
  'Each tour page shows inclusions, exclusions, payment terms, cancellation policy, and exact next steps before confirmation.':
    'প্রতিটি ট্যুর পেজে নিশ্চিতকরণের আগেই অন্তর্ভুক্তি, বাদ পড়া খরচ, পেমেন্টের নিয়ম, বাতিল নীতিমালা এবং পরবর্তী ধাপগুলো পরিষ্কারভাবে দেওয়া থাকে।',
  'The fine print, made human': 'সহজ ভাষায় নিয়মকানুন',
  'Terms and policies': 'শর্ত ও নীতিমালা',
  'Clear expectations make better trips.':
    'স্বচ্ছ ধারণা প্রতিটি ভ্রমণকে আরও সুন্দর করে।',
  'Booking and payment': 'বুকিং ও পেমেন্ট',
  'Prices are shown in BDT. Your seat is held for a limited window during checkout. Payment is confirmed only after server-side verification.':
    'সকল মূল্য বাংলাদেশি টাকায় (BDT) দেখানো হয়। চেকআউটের সময় সীমিত সময়ের জন্য আপনার আসন ধরে রাখা হয়। সার্ভার-সাইড যাচাইয়ের পরই পেমেন্ট নিশ্চিত হয়।',
  'Cancellation and refund': 'বাতিল ও রিফান্ড',
  'Eligibility and estimated refund amounts are shown before confirmation. Final handling follows the policy attached to your departure.':
    'নিশ্চিতকরণের আগেই বাতিলের শর্ত ও আনুমানিক রিফান্ডের পরিমাণ দেখানো হয়। চূড়ান্ত প্রক্রিয়া আপনার যাত্রার নির্ধারিত নীতিমালা অনুযায়ী সম্পন্ন হয়।',
  'Privacy': 'গোপনীয়তা',
  'We collect only the information needed to operate your booking and support your trip. Sensitive participant information is restricted by role.':
    'আপনার বুকিং পরিচালনা ও ভ্রমণে সহায়তার জন্য প্রয়োজনীয় তথ্যই শুধু আমরা সংগ্রহ করি। সংবেদনশীল তথ্য শুধুমাত্র অনুমোদিত দায়িত্বপ্রাপ্তদের জন্য সীমাবদ্ধ।',
  'Your Tour Ostad': 'আপনার Tour Ostad',
  'Keep your stories': 'আপনার সব গল্প রাখুন',
  'in one place.': 'এক জায়গায়।',
  'Upcoming': 'আসন্ন ভ্রমণ',
  'Account': 'অ্যাকাউন্ট',
  'Payment Pending': 'পেমেন্ট অপেক্ষমাণ',
  'Meet-up': 'সাক্ষাতের স্থান',
  'View booking': 'বুকিং দেখুন',
  'Edit profile': 'প্রোফাইল সম্পাদনা করুন',
  'Past stories': 'পূর্ববর্তী ভ্রমণ',
  '4 trips': '৪টি ভ্রমণ',
  '6 tours': '৬টি ট্যুর',
  'Your journeys': 'আপনার যাত্রাসমূহ',
  'My bookings.': 'আমার বুকিংসমূহ।',
  'Keep every booking, status, payment, and receipt in one place.':
    'প্রতিটি বুকিং, অবস্থা, পেমেন্ট ও রসিদ এক জায়গায় রাখুন।',
  'Pending': 'অপেক্ষমাণ',
  'Open': 'খুলুন',
  'Guest booking': 'গেস্ট বুকিং',
  'Find your booking.': 'আপনার বুকিং খুঁজুন।',
  'Use the booking reference and the email used at checkout. The backend must rate-limit this lookup and return a short-lived access token.':
    'চেকআউটে ব্যবহৃত বুকিং রেফারেন্স ও ইমেইল দিন। সার্ভার এই অনুসন্ধান নিরাপদভাবে যাচাই করে সাময়িক অ্যাক্সেস টোকেন প্রদান করবে।',
  'Booking reference': 'বুকিং রেফারেন্স',
  'Look up booking': 'বুকিং খুঁজুন',
  'Demo lookup complete. Connect POST /api/v1/bookings/guest-lookup for real results.':
    'ডেমো অনুসন্ধান সম্পন্ন হয়েছে। আসল ফলাফলের জন্য সার্ভার সংযোগ করুন।',
  'Password recovery': 'পাসওয়ার্ড পুনরুদ্ধার',
  'Make a fresh start.': 'নতুন করে শুরু করুন।',
  'Request a time-limited reset link or submit a reset token from your email.':
    'ইমেইলে সময়সীমিত রিসেট লিংক অনুরোধ করুন অথবা প্রাপ্ত টোকেন জমা দিন।',
  'If an account exists, a reset link is on its way.':
    'এই ইমেইলে অ্যাকাউন্ট থাকলে রিসেট লিংক পাঠানো হয়েছে।',
  'Send reset link': 'রিসেট লিংক পাঠান',
  'Email verification': 'ইমেইল যাচাইকরণ',
  'Check your inbox.': 'আপনার ইনবক্স দেখুন।',
  'Your verification link is single-use and time-limited. When the backend is connected, this page will validate the token and expose a resend action for expired links.':
    'আপনার যাচাইকরণ লিংকটি একবার ব্যবহারযোগ্য এবং সময়সীমিত। সার্ভার যুক্ত হলে এখানে টোকেন যাচাই ও নতুন লিংক পাঠানোর সুবিধা পাওয়া যাবে।',
  'Waiting for verification': 'যাচাইয়ের অপেক্ষায়',
  'Return to sign in': 'সাইন ইন পেজে ফিরুন',
  'That path wandered off.': 'এই পথটি হারিয়ে গেছে।',
  'We could not find the page you requested.':
    'আপনার খোঁজা পেজটি পাওয়া যায়নি।',
  'Back to discover': 'মূল পাতায় ফিরুন',
  ...staffBn,
  ...adminBn,
  ...userBn,
};

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (value: string) => string;
  formatNumber: (value: number) => string;
  localizeDigits: (value: string | number) => string;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => undefined,
  t: (value) => value,
  formatNumber: (value) => value.toLocaleString(),
  localizeDigits: (value) => String(value),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');

  useEffect(() => {
    const saved = window.localStorage.getItem(
      'tour-ostad-language',
    ) as Language | null;
    if (saved === 'bn') setLanguage('bn');
  }, []);

  useEffect(() => {
    window.localStorage.setItem('tour-ostad-language', language);
    document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (text: string) => (language === 'bn' ? (bn[text] ?? text) : text),
      formatNumber: (num: number) =>
        language === 'bn'
          ? toBanglaDigits(num.toLocaleString('en-US'))
          : num.toLocaleString('en-US'),
      localizeDigits: (input: string | number) =>
        language === 'bn' ? toBanglaDigits(input) : String(input),
    }),
    [language],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
