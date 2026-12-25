'use client';

import './language-switch.css';
import './site-footer.css';
import './site-header.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useLanguage } from '@/components/language-provider';
import {
  useCompanyBrandLogo,
  useCompanyBrandName,
} from '@/components/company-branding-provider';
import { apiFetch } from '@/lib/api-client';
import { DEFAULT_COMPANY_SETTINGS } from '@/lib/settings/company-settings-shared';
import { USE_MOCK_API } from '@/lib/runtime-mode';

const nav = [
  ['Discover', '/'],
  ['Tours', '/catalog'],
  ['Our story', '/about'],
  ['Contact', '/contact'],
];

export function SiteHeader() {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const brandLogoUrl = useCompanyBrandLogo();
  const brandName = useCompanyBrandName();
  const toggleLanguage = () => setLanguage(language === 'en' ? 'bn' : 'en');

  return (
    <header className="site-header site-header-pill">
      <Link className="brand" href="/" onClick={() => setMenuOpen(false)}>
        <img src={brandLogoUrl} alt="" />
        <span>{brandName}</span>
      </Link>
      <nav aria-label="Primary navigation">
        {nav.map(([label, href]) => (
          <Link
            className={path === href ? 'active' : ''}
            key={href}
            href={href}
          >
            {t(label)}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <button
          className="language"
          type="button"
          aria-label="Switch language"
          onClick={toggleLanguage}
        >
          <span className={language === 'en' ? 'language-active' : ''}>EN</span>
          <i>/</i>
          <span className={language === 'bn' ? 'language-active' : ''}>
            বাং
          </span>
          <b>⌄</b>
        </button>
        <Link className="saved-button" href="/account" aria-label={t('Saved tours')}>
          <span className="saved-icon" aria-hidden="true">
            ▱
          </span>
          <small>{t('Saved')}</small>
        </Link>
        <Link className="outline-button sign-in-button" href="/auth/login">
          {t('Sign in')}
        </Link>
        <button
          className="menu-button"
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? '×' : '☰'}
        </button>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {nav.map(([label, href]) => (
            <Link
              className={path === href ? 'active' : ''}
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
            >
              {t(label)}
            </Link>
          ))}
          <Link href="/account" onClick={() => setMenuOpen(false)}>
            {t('Saved tours')}
          </Link>
          <Link href="/auth/login" onClick={() => setMenuOpen(false)}>
            {t('Sign in')}
          </Link>
          <button
            type="button"
            className="soft-button"
            onClick={() => {
              toggleLanguage();
              setMenuOpen(false);
            }}
          >
            {language === 'bn' ? t('Switch to English') : t('Switch to Bangla')}
          </button>
        </nav>
      )}
    </header>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type PublicCompanyContact = {
  companyName: string;
  supportEmail: string;
  supportPhone: string;
};

export function SiteFooter() {
  const { t, language, setLanguage, localizeDigits } = useLanguage();
  const brandLogoUrl = useCompanyBrandLogo();
  const brandName = useCompanyBrandName();
  const [email, setEmail] = useState('');
  const [subError, setSubError] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [companyContact, setCompanyContact] = useState<PublicCompanyContact | null>(null);
  const [companyContactError, setCompanyContactError] = useState(false);

  useEffect(() => {
    if (USE_MOCK_API) {
      setCompanyContact({
        companyName: DEFAULT_COMPANY_SETTINGS.companyName,
        supportEmail: DEFAULT_COMPANY_SETTINGS.supportEmail,
        supportPhone: DEFAULT_COMPANY_SETTINGS.supportPhone,
      });
      return;
    }

    let active = true;
    const fetchContact = () => apiFetch<PublicCompanyContact>('/company/contact', {
      forceLive: true,
      cache: 'no-store',
    });
    async function loadContact() {
      try {
        const contact = await fetchContact();
        if (active) setCompanyContact(contact);
      } catch (firstError) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        try {
          const contact = await fetchContact();
          if (active) setCompanyContact(contact);
        } catch (retryError) {
          if (!active) return;
          console.error('Could not load public company contact details.', {
            firstError,
            retryError,
          });
          setCompanyContactError(true);
        }
      }
    }
    void loadContact();
    return () => {
      active = false;
    };
  }, []);

  function handleSubscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = email.trim();
    if (!EMAIL_RE.test(cleaned)) {
      setSubError(t('Please enter a valid email address.'));
      return;
    }
    setSubError('');
    setSubscribed(true);
    setEmail('');
  }

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-cta">
          <div className="footer-cta-copy">
            <div className="eyebrow">{t('Good trips only')}</div>
            <h2>{t('Ready for your next Bangladesh story?')}</h2>
            <p>
              {t(
                'Join a small-group departure or build a private itinerary tailored around your dates.',
              )}
            </p>
          </div>
          <div className="footer-cta-actions">
            <Link className="primary-button" href="/catalog">
              {t('Explore tours ↗')}
            </Link>
            <Link className="footer-cta-secondary" href="/custom-tour">
              {t('Plan custom tour')}
            </Link>
          </div>
        </div>

        <div className="footer-grid">
          <div>
            <Link className="brand footer-brand" href="/">
              <img src={brandLogoUrl} alt="" />
              <span>{brandName}</span>
            </Link>
            <p className="footer-tagline">
              {t('Go a little further. Come back with a story.')}
            </p>
            <div className="footer-contact-list">
              <span className="footer-contact-item">
                <span className="footer-contact-icon" aria-hidden="true">
                  ✦
                </span>
                {t('Dhaka, Bangladesh')}
              </span>
              {companyContact ? (
                <>
                  <a
                    className="footer-contact-item"
                    href={`mailto:${companyContact.supportEmail}`}
                  >
                    <span className="footer-contact-icon" aria-hidden="true">
                      ✉
                    </span>
                    {companyContact.supportEmail}
                  </a>
                  <a
                    className="footer-contact-item"
                    href={`tel:${companyContact.supportPhone.replace(/[^\d+]/g, '')}`}
                  >
                    <span className="footer-contact-icon" aria-hidden="true">
                      ☎
                    </span>
                    {companyContact.supportPhone}
                  </a>
                </>
              ) : (
                <span className="footer-contact-item" role={companyContactError ? 'alert' : 'status'}>
                  {companyContactError
                    ? t('Support contact details are unavailable.')
                    : t('Loading company contact details…')}
                </span>
              )}
            </div>
            <button
              type="button"
              className="footer-lang-pill"
              onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
            >
              {language === 'bn' ? 'EN · Switch to English' : 'বাং · বাংলায় দেখুন'}
            </button>
          </div>

          <div className="footer-col">
            <h4>{t('Explore')}</h4>
            <div className="footer-links">
              <Link href="/catalog">{t('All tours')}</Link>
              <Link href="/tours/sajek-slow-high">
                {t('Sajek, Slow & High')}
              </Link>
              <Link href="/tours/saint-martin-blue">
                {t('Saint Martin Blue')}
              </Link>
              <Link href="/tours/sylhet-tea-trails">
                {t('Sylhet Tea Trails')}
              </Link>
              <Link href="/custom-tour">{t('Plan custom tour')}</Link>
            </div>
          </div>

          <div className="footer-col">
            <h4>{t('Support & trips')}</h4>
            <div className="footer-links">
              <Link href="/about">{t('Why Tour Ostad')}</Link>
              <Link href="/guest-lookup">{t('Find my booking')}</Link>
              <Link href="/bookings">{t('My bookings')}</Link>
              <Link href="/faq">{t('FAQs')}</Link>
              <Link href="/contact">{t('Talk to us')}</Link>
              <Link href="/terms">{t('Terms & policies')}</Link>
            </div>
          </div>

          <div className="footer-newsletter">
            <h4>{t('Stay curious')}</h4>
            <p>
              {t('New routes, soft launches, and travel notes. No noise.')}
            </p>
            {subscribed ? (
              <div className="footer-sub-success" role="status">
                <span className="footer-sub-check" aria-hidden="true">
                  ✓
                </span>
                <span>
                  {t(
                    "You're on the list! Watch your inbox for our next soft launch.",
                  )}
                </span>
              </div>
            ) : (
              <form className="subscribe" onSubmit={handleSubscribe} noValidate>
                <input
                  type="email"
                  aria-label={t('Email address')}
                  placeholder={t('Your email address')}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (subError) setSubError('');
                  }}
                />
                <button type="submit">{t('Join')}</button>
              </form>
            )}
            {subError && (
              <p className="footer-sub-error" role="alert">
                {subError}
              </p>
            )}
            <p className="footer-sub-note">
              {t('No spam. Unsubscribe anytime.')}
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {localizeDigits('2026')} {companyContact?.companyName ?? 'Tour Ostad'} ·{' '}
            {t('Made for curious people in Bangladesh ✦')}
          </span>
          <div className="footer-trust-pills">
            <span className="footer-trust-pill">
              ✓ {t('Secured by SSLCommerz')}
            </span>
            <span className="footer-trust-pill">
              ✦ {t('Transparent BDT pricing')}
            </span>
          </div>
          <button
            type="button"
            className="footer-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            {t('Back to top ↑')}
          </button>
        </div>
      </div>
    </footer>
  );
}
