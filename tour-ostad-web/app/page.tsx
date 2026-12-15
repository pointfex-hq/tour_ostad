'use client';
import './home-banner.css';
import Image from 'next/image';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { TourCard } from '@/components/tour-card';
import { HeroSearch } from '@/components/hero-search';
import { useLanguage } from '@/components/language-provider';

export default function HomePage() {
  const { t, language, localizeDigits } = useLanguage();

  return (
    <>
      <section className="hero hero-banner">
        <div className="hero-backdrop" aria-hidden="true">
          <Image
            src="/images/hero-sajek-hills.jpg"
            alt=""
            fill
            preload
            sizes="100vw"
            className="hero-backdrop-image"
          />
        </div>
        <div className="banner-copy">
          <div className="eyebrow">{t('Bangladesh, thoughtfully paced')}</div>
          <h1>
            {language === 'bn' ? (
              t('Take the scenic route.')
            ) : (
              <>
                Take the <em>scenic</em> route.
              </>
            )}
          </h1>
          <p className="hero-copy">
            {t(
              'Small-group journeys to hills, tea gardens, and mangrove rivers — planned with local hosts who know when to linger.',
            )}
          </p>
          <div className="hero-actions">
            <Link className="primary-button" href="/catalog">
              {t('Browse tours')}
            </Link>
            <Link className="soft-button" href="/about">
              {t('How we travel')}
            </Link>
          </div>
          <p className="hero-note">
            <b>↗ {localizeDigits('4.9')}</b>{' '}
            {t('across 340+ small-group trips · Honest pricing · Free changes up to 7 days')}
          </p>
        </div>
        <div className="hero-art">
          <div className="travel-title">
            {t('TRAVEL')} <span>{t('MORE')}</span>
          </div>
          <div className="stamp">
            {t('EST.')}
            <br />
            {t('2026')}
            <br />
            {t('DHAKA')}
          </div>
          <div className="hero-main-photo" />
          <div className="floating-card one">
            <span>
              {t('TEA')}
              <br />
              {t('TRAILS')}
            </span>
          </div>
          <div className="floating-card two">
            <span>
              {t('RIVER')}
              <br />
              {t('MIST')}
            </span>
          </div>
        </div>
      </section>
      <HeroSearch />
      <section className="section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">{t('Pick a feeling')}</div>
            <h2>{t('Popular right now')}</h2>
          </div>
          <Link className="text-link" href="/catalog">
            {t('See all tours ↗')}
          </Link>
        </div>
        <div className="tour-grid">
          {tours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      </section>
      <div className="feature-strip">
        <div className="feature-item">
          <span className="feature-icon">✦</span>
          <div>
            <h4>{t('Small groups')}</h4>
            <p>{t('More room for the good kind of quiet.')}</p>
          </div>
        </div>
        <div className="feature-item">
          <span className="feature-icon">♧</span>
          <div>
            <h4>{t('Local at heart')}</h4>
            <p>{t('People, food, stories - thoughtfully chosen.')}</p>
          </div>
        </div>
        <div className="feature-item">
          <span className="feature-icon">◌</span>
          <div>
            <h4>{t('Easy from start')}</h4>
            <p>{t('Clear prices, helpful humans, zero guesswork.')}</p>
          </div>
        </div>
        <div className="feature-item">
          <span className="feature-icon">↗</span>
          <div>
            <h4>{t('Good impact')}</h4>
            <p>{t('Leave lighter. Come back fuller.')}</p>
          </div>
        </div>
      </div>
      <section className="story-band">
        <div className="story-art">
          <div className="story-sticker">
            {t('made for')}
            <br />
            {t('the curious')}
          </div>
        </div>
        <div>
          <div className="eyebrow">{t('Who we are')}</div>
          <h2>{t('A small team building the kind of trips we wished existed.')}</h2>
          <p className="hero-copy">
            {t(
              'No rushed checklists, no hidden surcharges. Just clear itineraries, local drivers and guides paid fairly, and evenings left open for tea.',
            )}
          </p>
          <Link className="primary-button" href="/about">
            {t('Meet our story')}
          </Link>
        </div>
      </section>
    </>
  );
}
