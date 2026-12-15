'use client';
import './home-banner.css';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { tours as defaultTours } from '@/lib/mock-data';
import { TourCard } from '@/components/tour-card';
import { HeroSearch } from '@/components/hero-search';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_ADMIN_TOURS,
  DEFAULT_CMS,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminTourPackage,
  type WebsiteCmsContent,
} from '@/lib/admin-store';
import type { Tour } from '@/lib/types';

function toPublicTour(pkg: AdminTourPackage): Tour {
  return {
    id: pkg.id,
    slug: pkg.slug,
    title: pkg.title,
    destination: pkg.destination,
    durationDays: pkg.durationDays,
    difficulty: pkg.difficulty,
    tag: pkg.tag,
    description: pkg.description,
    startingPrice: { amount: pkg.startingPrice, currency: 'BDT' },
    coverImage: { url: pkg.coverImage, alt: pkg.title },
    departures: [
      {
        id: pkg.departureId,
        date: pkg.departureDate,
        endDate: pkg.endDate,
        meetingPoint: pkg.meetingPoint,
        capacity: pkg.capacity,
        seatsLeft: pkg.seatsLeft,
        availability:
          pkg.seatsLeft <= 0
            ? 'sold_out'
            : pkg.seatsLeft <= 4
              ? 'limited'
              : 'available',
        prices: {
          adult: pkg.adultPrice,
          child: pkg.childPrice,
          infant: pkg.infantPrice,
        },
      },
    ],
    itinerary: pkg.itinerary.map((d) => ({
      day: d.day,
      title: d.title,
      body: d.body,
    })),
    inclusions: pkg.inclusions,
    exclusions: pkg.exclusions,
  };
}

export default function HomePage() {
  const { t, language, localizeDigits } = useLanguage();
  const [cms, setCms] = useState<WebsiteCmsContent>(DEFAULT_CMS);
  const [publicTours, setPublicTours] = useState<Tour[]>(defaultTours);

  useEffect(() => {
    const sync = () => {
      setCms(readStore(STORE_KEYS.cms, DEFAULT_CMS));
      const storedTours = readStore<AdminTourPackage[]>(
        STORE_KEYS.tours,
        DEFAULT_ADMIN_TOURS,
      );
      const published = storedTours
        .filter((item) => item.status === 'Published')
        .map(toPublicTour);
      if (published.length > 0) setPublicTours(published);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const isCustomHeadline =
    cms.heroHeadlineStart !== DEFAULT_CMS.heroHeadlineStart ||
    cms.heroHeadlineHighlight !== DEFAULT_CMS.heroHeadlineHighlight ||
    cms.heroHeadlineEnd !== DEFAULT_CMS.heroHeadlineEnd;

  return (
    <>
      <section className="hero hero-banner">
        <div className="hero-backdrop" aria-hidden="true">
          <Image
            src={cms.heroBackgroundPhoto}
            alt=""
            fill
            preload
            unoptimized={cms.heroBackgroundPhoto.startsWith('data:')}
            sizes="100vw"
            className="hero-backdrop-image"
          />
        </div>
        <div className="banner-copy">
          <div className="eyebrow">{t(cms.heroEyebrow)}</div>
          <h1>
            {language === 'bn' && !isCustomHeadline ? (
              t('Take the scenic route.')
            ) : (
              <>
                {cms.heroHeadlineStart}{' '}
                <em>{cms.heroHeadlineHighlight}</em> {cms.heroHeadlineEnd}
              </>
            )}
          </h1>
          <p className="hero-copy">{t(cms.heroSubtitle)}</p>
          <div className="hero-actions">
            <Link className="primary-button" href="/catalog">
              {t(cms.heroPrimaryCta)}
            </Link>
            <Link className="soft-button" href="/about">
              {t(cms.heroSecondaryCta)}
            </Link>
          </div>
          <p className="hero-note">
            <b>↗ {localizeDigits(cms.heroRatingScore)}</b>{' '}
            {t(cms.heroRatingText)}
          </p>
        </div>
        <div className="hero-art">
          <div className="travel-title">
            {t(cms.heroArtTop)} <span>{t(cms.heroArtBottom)}</span>
          </div>
          <div className="stamp">
            {t(cms.heroStampLine1)}
            <br />
            {t(cms.heroStampLine2)}
            <br />
            {t(cms.heroStampLine3)}
          </div>
          <div
            className="hero-main-photo"
            style={{ backgroundImage: `url("${cms.heroMainPhoto}")` }}
          />
          <div
            className="floating-card one"
            style={{ backgroundImage: `url("${cms.floatingCardOnePhoto}")` }}
          >
            <span>
              {t(cms.floatingCardOneTop)}
              <br />
              {t(cms.floatingCardOneBottom)}
            </span>
          </div>
          <div
            className="floating-card two"
            style={{ backgroundImage: `url("${cms.floatingCardTwoPhoto}")` }}
          >
            <span>
              {t(cms.floatingCardTwoTop)}
              <br />
              {t(cms.floatingCardTwoBottom)}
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
          {publicTours.map((tour) => (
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
          <div className="eyebrow">{t(cms.storyEyebrow)}</div>
          <h2>{t(cms.storyHeadline)}</h2>
          <p className="hero-copy">{t(cms.storyCopy)}</p>
          <Link className="primary-button" href="/about">
            {t('Meet our story')}
          </Link>
        </div>
      </section>
    </>
  );
}
