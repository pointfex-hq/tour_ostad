import { useLanguage } from './language-provider';

const translations: Record<string,string> = {
  "Welcome back.": "আবার স্বাগতম।",
  "Your next journey through Bangladesh starts here.": "বাংলাদেশে আপনার পরের ভ্রমণ শুরু হোক এখান থেকেই।",
  "Sign in to Tour Ostad": "ট্যুর ওস্তাদে প্রবেশ করুন",
  "Make room for more.": "নতুন ভ্রমণের সঙ্গী হোন।",
  "Create an account for faster booking and easy trip updates.": "সহজে বুকিং করতে ও ভ্রমণের খবর পেতে অ্যাকাউন্ট খুলুন।",
  "Create an account": "অ্যাকাউন্ট খুলুন",
  "Full name": "পুরো নাম",
  "Mobile number": "মোবাইল নম্বর",
  "Email address": "ইমেইল ঠিকানা",
  "Password": "পাসওয়ার্ড",
  "Confirm password": "পাসওয়ার্ড আবার লিখুন",
  "Hide password": "পাসওয়ার্ড আড়াল করুন",
  "Show password": "পাসওয়ার্ড দেখুন",
  "Please wait…": "একটু অপেক্ষা করুন…",
  "Sign in": "প্রবেশ করুন",
  "Create my account": "আমার অ্যাকাউন্ট খুলুন",
  "New here? Create an account": "নতুন এসেছেন? অ্যাকাউন্ট খুলুন",
  "Already have an account? Sign in": "আগেই অ্যাকাউন্ট খুলেছেন? প্রবেশ করুন",
  "Passwords must match.": "দুটি পাসওয়ার্ড একই হতে হবে।",
  "Check your email to verify your account.": "অ্যাকাউন্ট যাচাই করতে আপনার ইমেইল দেখুন।",
  "Demo mode. Live authentication is available when the server is connected.": "এটি ডেমো সংস্করণ। সার্ভার যুক্ত হলে অ্যাকাউন্ট সেবা চালু হবে।",
  "We could not process your request. Please try again.": "আপনার অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।",
  "Please complete this field.": "এই ঘরটি পূরণ করুন।",
  "Enter a valid email address.": "সঠিক ইমেইল ঠিকানা লিখুন।",
  "e.g. Sifat Rahman": "যেমন: সিফাত রহমান",
  "e.g. +8801712345678": "যেমন: +8801712345678",
  "e.g. you@example.com": "যেমন: you@example.com",
  "Enter your password": "আপনার পাসওয়ার্ড লিখুন",
  "Create a strong password": "একটি শক্তিশালী পাসওয়ার্ড দিন",
  "Re-enter your password": "পাসওয়ার্ডটি আবার লিখুন"
};

export function useAuthCopy() {
  const { language } = useLanguage();
  return (message: string) => language === 'bn' ? translations[message] ?? translations['We could not process your request. Please try again.'] : message;
}
