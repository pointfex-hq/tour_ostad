'use client';
import { TravellerStories } from './traveller-stories';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import type { Tour } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';

export default function StoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const bn = useLanguage().language === 'bn';
  const [gallery, setGallery] = useState<Tour[]>([]);
  useEffect(() => {
    let active = true;
    api
      .packages()
      .then((packages) => {
        if (active && Array.isArray(packages)) setGallery(packages);
      })
      .catch(() => {
        if (active) setGallery([]);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      {children}
      <section className="page-shell">
        <div className="section-heading">
          <h2>{bn ? 'আমাদের ভ্রমণের গল্প' : 'Our journey through Bangladesh'}</h2>
        </div>
        <p>
          {bn
            ? 'স্থানীয় মানুষের অভিজ্ঞতা আর প্রকৃতিকে কাছ থেকে জানার সুযোগ রেখেই আমরা প্রতিটি ভ্রমণ সাজাই।'
            : 'We build our itineraries around local knowledge, with time to walk a trail, share a meal and get to know a place.'}
        </p>
        <h2>{bn ? 'বাংলাদেশের ছবি' : 'Bangladesh in photographs'}</h2>
        <div className="tour-grid">
          {gallery.map((tour) => (
            <figure key={tour.id}>
              <img
                style={{
                  width: '100%',
                  aspectRatio: '4/3',
                  objectFit: 'cover',
                  borderRadius: 18,
                }}
                src={tour.coverImage?.url || '/assets/hero-bangladesh.png'}
                alt=""
              />
              <figcaption>
                {bn
                  ? ((
                      {
                        Sajek: 'সাজেক',
                        Sylhet: 'সিলেট',
                        'Saint Martin': 'সেন্ট মার্টিন',
                      } as Record<string, string>
                    )[tour.destination] ?? tour.destination)
                  : tour.destination}
              </figcaption>
            </figure>
          ))}
        </div>
        <TravellerStories bn={bn} />
        <div className="section-heading">
          <h2>{bn ? 'পরের ভ্রমণ কোথায়?' : 'Plan your next trip'}</h2>
          <p>
            {bn
              ? 'আপনার পছন্দের গন্তব্য বেছে নিন।'
              : 'Choose a place and find a departure that fits your plans.'}
          </p>
          <Link className="primary-button" href="/catalog">
            {bn ? 'ভ্রমণ দেখুন' : 'Explore tours'}
          </Link>
        </div>
      </section>
    </>
  );
}
