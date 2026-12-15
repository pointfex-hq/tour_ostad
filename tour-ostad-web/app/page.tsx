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
      slots: d.slots,
    })),
    inclusions: pkg.inclusions,
    exclusions: pkg.exclusions,
  };
}

export default function HomePage() {
  const { t, language, localizeDigits } = useLanguage();
  const [cms, setCms] = useState<WebsiteCmsContent>(DEFAULT_CMS);
  const [publicTours, setPublicTours] = useState<Tour[]>(defaultTours);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);

  const heroBackgrounds = Array.from(
    new Set([cms.heroBackgroundPhoto, cms.heroMainPhoto]),
  ).filter(Boolean);
  const heroSlideCount = heroBackgrounds.length;

  useEffect(() => {
    if (heroSlideCount < 2) return;

    const timer = window.setInterval(() => {
      setHeroSlideIndex((current) => (current + 1) % heroSlideCount);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [heroSlideCount]);

  useEffect(() => {
    const sync = () => {
      setCms({
        ...DEFAULT_CMS,
        ...readStore<Partial<WebsiteCmsContent>>(STORE_KEYS.cms, DEFAULT_CMS),
      });
      setHeroSlideIndex(0);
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
          {heroBackgrounds.map((background, index) => (
            <Image
              key={background}
              src={background}
              alt=""
              fill
              loading="eager"
              fetchPriority={index === heroSlideIndex ? 'high' : 'auto'}
              unoptimized={background.startsWith('data:')}
              sizes="100vw"
              className={`hero-backdrop-image${index === heroSlideIndex ? ' is-active' : ''}`}
            />
          ))}
        </div>
        {heroSlideCount > 1 && (
          <div
            className="hero-image-navigation"
            role="group"
            aria-label={t('Hero image navigation')}
          >
            <button
              className="hero-image-nav-arrow"
              type="button"
              aria-label={t('Previous hero image')}
              onClick={() =>
                setHeroSlideIndex(
                  (current) => (current - 1 + heroSlideCount) % heroSlideCount,
                )
              }
            >
              ‹
            </button>
            <button
              className="hero-image-nav-arrow"
              type="button"
              aria-label={t('Next hero image')}
              onClick={() =>
                setHeroSlideIndex((current) => (current + 1) % heroSlideCount)
              }
            >
              ›
            </button>
          </div>
        )}
        {heroSlideCount > 1 && (
          <div className="hero-image-nav-dots">
            {heroBackgrounds.map((_, index) => (
              <button
                key={index}
                className={`hero-image-nav-dot${index === heroSlideIndex ? ' is-active' : ''}`}
                type="button"
                aria-label={`${t('Go to hero image')} ${localizeDigits(index + 1)}`}
                aria-pressed={index === heroSlideIndex}
                onClick={() => setHeroSlideIndex(index)}
              />
            ))}
          </div>
        )}
        <div className="hero-content">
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
            <h2 className="travel-title">
              {t(cms.heroArtTop)}
              <span>{t(cms.heroArtBottom)}</span>
            </h2>
            <div className="stamp">
              <span>{t(cms.heroStampLine1)}</span>
              <span>{t(cms.heroStampLine2)}</span>
              <span>{t(cms.heroStampLine3)}</span>
            </div>
            {cms.floatingCardOnePhoto && (
              <div className="hero-art-card-wrap hero-art-card-wrap-one">
                <figure className="hero-art-card">
                  <div className="hero-art-card-photo">
                    <Image
                      src={cms.floatingCardOnePhoto}
                      alt=""
                      fill
                      sizes="(max-width: 1200px) 18vw, 190px"
                      unoptimized={cms.floatingCardOnePhoto.startsWith('data:')}
                      className="hero-art-card-image"
                    />
                  </div>
                  <figcaption>
                    <span>{t(cms.floatingCardOneTop)}</span>
                    <span>{t(cms.floatingCardOneBottom)}</span>
                  </figcaption>
                </figure>
              </div>
            )}
            {cms.floatingCardTwoPhoto && (
              <div className="hero-art-card-wrap hero-art-card-wrap-two">
                <figure className="hero-art-card">
                  <div className="hero-art-card-photo">
                    <Image
                      src={cms.floatingCardTwoPhoto}
                      alt=""
                      fill
                      sizes="(max-width: 1200px) 20vw, 210px"
                      unoptimized={cms.floatingCardTwoPhoto.startsWith('data:')}
                      className="hero-art-card-image"
                    />
                  </div>
                  <figcaption>
                    <span>{t(cms.floatingCardTwoTop)}</span>
                    <span>{t(cms.floatingCardTwoBottom)}</span>
                  </figcaption>
                </figure>
              </div>
            )}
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
