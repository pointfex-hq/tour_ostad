import type { MediaAttribution } from '../types';

const APP_SOURCE = 'tour_ostad';

export function legacyUnsplashAttribution(fields: {
  attribution?: unknown;
  photographerUrl?: unknown;
  sourceUrl?: unknown;
}): MediaAttribution | undefined {
  if (
    typeof fields.attribution !== 'string' ||
    typeof fields.photographerUrl !== 'string' ||
    typeof fields.sourceUrl !== 'string'
  ) {
    return undefined;
  }
  try {
    const photographerUrl = new URL(fields.photographerUrl);
    const sourceUrl = new URL(fields.sourceUrl);
    const hasTracking = (url: URL) =>
      url.searchParams.get('utm_source') === APP_SOURCE &&
      url.searchParams.get('utm_medium') === 'referral';
    if (
      photographerUrl.protocol !== 'https:' ||
      photographerUrl.hostname !== 'unsplash.com' ||
      sourceUrl.protocol !== 'https:' ||
      sourceUrl.hostname !== 'unsplash.com' ||
      !hasTracking(photographerUrl) ||
      !hasTracking(sourceUrl)
    ) {
      return undefined;
    }
    return {
      photographerName: fields.attribution,
      photographerUrl: photographerUrl.toString(),
      sourceUrl: sourceUrl.toString(),
    };
  } catch {
    return undefined;
  }
}

export function resizeLegacyUnsplashImageUrl(imageUrl: string, width: number): string | null {
  try {
    const url = new URL(imageUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'images.unsplash.com') return null;
    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'crop');
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', '80');
    return url.toString();
  } catch {
    return null;
  }
}
