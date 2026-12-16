'use client';

import { KeyboardEvent, useState } from 'react';
import type { Tour } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';
import './trip-gallery.css';

const views: Record<string, [number, string, string, string, string]> = {
  'pkg-sajek': [
    0,
    'Sunrise over the ridges of Sajek',
    'G.B. G.Son',
    '58631098',
    'by-sa/4.0',
  ],
  'pkg-saint-martin': [
    1,
    'Fishing boats off Saint Martin',
    'Crysis Rubel, cropped by JamesA',
    '26773670',
    'by/2.0',
  ],
  'pkg-sylhet': [
    2,
    'Tea gardens at Malini Chora',
    'Shahnoor Habib Munmun',
    '8830684',
    'by/3.0',
  ],
};

export function TripGallery({ tour }: { tour: Tour }) {
  const { t, localizeDigits } = useLanguage();
  const [index, setIndex] = useState(0);
  const view = views[tour.id];
  const images = [tour.coverImage, ...(tour.gallery ?? [])];
  if (view && !tour.gallery?.length) {
    images.push({ url: '/assets/trip-' + view[0] + '.jpg', alt: view[1] });
  }

  const total = images.length;
  const hasMultiple = total > 1;

  function showPrev() {
    setIndex((current) => (current - 1 + total) % total);
  }

  function showNext() {
    setIndex((current) => (current + 1) % total);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!hasMultiple) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      showNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showPrev();
    }
  }

  return (
    <figure className="trip-photos" onKeyDown={handleKeyDown}>
      <div className="trip-photo-stage">
        <img src={images[index].url} alt={t(images[index].alt)} />
        {hasMultiple && (
          <>
            <button
              type="button"
              className="gallery-nav gallery-nav-prev"
              aria-label={t('Previous photo')}
              onClick={showPrev}
            >
              ‹
            </button>
            <button
              type="button"
              className="gallery-nav gallery-nav-next"
              aria-label={t('Next photo')}
              onClick={showNext}
            >
              ›
            </button>
            <span className="gallery-counter" aria-live="polite">
              {localizeDigits(index + 1)} / {localizeDigits(total)}
            </span>
          </>
        )}
      </div>

      <div className="trip-thumbs" role="group" aria-label="Tour photos">
        {images.map((image, i) => (
          <button
            key={image.url}
            type="button"
            className="trip-thumb"
            aria-label={`View photo ${i + 1}: ${t(image.alt)}`}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            <img src={image.url} alt={t(image.alt)} />
          </button>
        ))}
      </div>

      {images[index]?.attribution ? (
        <figcaption>
          Photo by{' '}
          <a href={images[index].attribution.photographerUrl} target="_blank" rel="noreferrer">
            {images[index].attribution.photographerName}
          </a>{' '}
          on{' '}
          <a href={images[index].attribution.sourceUrl} target="_blank" rel="noreferrer">
            Unsplash
          </a>
        </figcaption>
      ) : view ? (
        <figcaption>
          <a href={'https://commons.wikimedia.org/?curid=' + view[3]}>
            {t(view[1])} · {view[2]}
          </a>{' '}
          ·{' '}
          <a href={'https://creativecommons.org/licenses/' + view[4] + '/'}>
            CC {view[4].toUpperCase()}
          </a>
        </figcaption>
      ) : null}
    </figure>
  );
}
