'use client';
import { useState } from 'react';
import type { Tour } from '@/lib/types';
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
  const [index, setIndex] = useState(0);
  const view = views[tour.id];
  const images = [tour.coverImage];
  if (view)
    images.push({ url: '/assets/trip-' + view[0] + '.jpg', alt: view[1] });
  return (
    <figure className="trip-photos">
      <img src={images[index].url} alt={images[index].alt} />
      <div>
        {images.map((image, i) => (
          <button
            key={image.url}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            <img src={image.url} alt={image.alt} />
          </button>
        ))}
      </div>
      {view && (
        <figcaption>
          <a href={'https://commons.wikimedia.org/?curid=' + view[3]}>
            {view[1]} · {view[2]}
          </a>{' '}
          ·{' '}
          <a href={'https://creativecommons.org/licenses/' + view[4] + '/'}>
            CC {view[4].toUpperCase()}
          </a>
        </figcaption>
      )}
    </figure>
  );
}
