'use client';

import './language-switch.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useLanguage } from '@/components/language-provider';

const nav = [['Discover', '/'], ['Tours', '/catalog'], ['Our story', '/about'], ['Contact', '/contact']];

export function SiteHeader() {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const toggleLanguage = () => setLanguage(language === 'en' ? 'bn' : 'en');
  return <header className="site-header"><Link className="brand" href="/" onClick={() => setMenuOpen(false)}><img src="/assets/Logo.png" alt="" /> <span>Tour <b>Ostad</b></span></Link><nav aria-label="Primary navigation">{nav.map(([label, href]) => <Link className={path === href ? 'active' : ''} key={href} href={href}>{t(label)}</Link>)}</nav><div className="header-actions"><button className="language" type="button" aria-label="Switch language" onClick={toggleLanguage}><span className={language === 'en' ? 'language-active' : ''}>EN</span><i>/</i><span className={language === 'bn' ? 'language-active' : ''}>বাং</span><b>⌄</b></button><Link className="saved-button" href="/account" aria-label={t('Saved tours')}><span className="saved-icon" aria-hidden="true">▱</span><small>{t('Saved')}</small></Link><Link className="outline-button sign-in-button" href="/auth/login">{t('Sign in')}</Link><button className="menu-button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? '×' : '☰'}</button></div>{menuOpen && <nav className="mobile-nav" aria-label="Mobile navigation">{nav.map(([label, href]) => <Link className={path === href ? 'active' : ''} key={href} href={href} onClick={() => setMenuOpen(false)}>{t(label)}</Link>)}<Link href="/account" onClick={() => setMenuOpen(false)}>{t('Saved tours')}</Link><Link href="/auth/login" onClick={() => setMenuOpen(false)}>{t('Sign in')}</Link></nav>}</header>;
}

export function SiteFooter() { const { t, language } = useLanguage(); return <footer className="footer"><div className="footer-grid"><div><div className="brand footer-brand"><img src="/assets/Logo.png" alt="" /> Tour <b>Ostad</b></div><p>{language === 'bn' ? 'আরেকটু দূরে চলুন।' : 'Go a little further.'}<br />{language === 'bn' ? 'গল্প নিয়ে ফিরুন।' : 'Come back with a story.'}</p></div><div><h4>{language === 'bn' ? 'ঘুরে দেখুন' : 'Explore'}</h4><Link href="/catalog">{t('All tours')}</Link><Link href="/about">{t('Why Tour Ostad')}</Link></div><div><h4>{language === 'bn' ? 'সহায়তা' : 'Help'}</h4><Link href="/contact">{t('Talk to us')}</Link><Link href="/faq">{t('FAQs')}</Link><Link href="/terms">{t('Terms & policies')}</Link></div><div><h4>{t('Stay curious')}</h4><p>{language === 'bn' ? 'নতুন গন্তব্য আর ভ্রমণের খবর জানুন।' : 'New routes, soft launches, and travel notes. No noise.'}</p><div className="subscribe"><input aria-label="Email address" placeholder={language === 'bn' ? 'আপনার ইমেইল ঠিকানা' : 'Your email address'} /><button>{t('Join')}</button></div></div></div><div className="footer-bottom"><span>© 2026 Tour Ostad</span><span>{language === 'bn' ? 'বাংলাদেশের ভ্রমণপ্রেমীদের জন্য ✦' : 'Made for curious people in Bangladesh ✦'}</span></div></footer>; }
