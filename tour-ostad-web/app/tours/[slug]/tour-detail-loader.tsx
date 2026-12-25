'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { publicPackageToTour } from '@/lib/public-tour';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import type { PublicPackageDetail, Tour } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';
import { TourDetailView } from './tour-detail-view';

export function TourDetailLoader({ slug }: { slug: string }) {
  const { t, language } = useLanguage();
  const [tour, setTour] = useState<Tour | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setErrorMessage('');

    const loadTour = async () => {
      try {
        if (USE_MOCK_API) {
          const result = await apiFetch<Tour | undefined>(
            `/packages/${encodeURIComponent(slug)}`,
            { signal: controller.signal },
          );
          if (!controller.signal.aborted) {
            if (result) {
              setTour(result);
              setStatus('ready');
            } else {
              setStatus('not-found');
            }
          }
          return;
        }

        const result = await apiFetch<PublicPackageDetail>(
          `/packages/${encodeURIComponent(slug)}?lang=${language}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          setTour(publicPackageToTour(result));
          setStatus('ready');
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const apiError = error as ApiError;
        if (apiError.error?.code === 'NOT_FOUND') {
          setStatus('not-found');
        } else {
          setErrorMessage(
            apiError.error?.message ?? 'Could not load this tour. Please try again.',
          );
          setStatus('error');
        }
      }
    };

    void loadTour();
    return () => controller.abort();
  }, [language, slug]);

  if (status === 'loading') {
    return <section className="page-shell" role="status">{t('Loading tour…')}</section>;
  }

  if (status === 'not-found') {
    return (
      <section className="page-shell">
        <h1>{t('Tour not found')}</h1>
        <p>{t('This tour may no longer be available.')}</p>
        <Link className="primary-button" href="/catalog">{t('Browse tours')}</Link>
      </section>
    );
  }

  if (status === 'error' || !tour) {
    return (
      <section className="page-shell">
        <h1>{t('Could not load this tour')}</h1>
        <p className="form-error" role="alert">{t(errorMessage)}</p>
        <Link className="outline-button" href="/catalog">{t('Back to tours')}</Link>
      </section>
    );
  }

  return <TourDetailView tour={tour} />;
}
