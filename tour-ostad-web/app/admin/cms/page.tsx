'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import {
  DEFAULT_CMS,
  decodeWebsiteCmsBody,
  encodeWebsiteCmsBody,
  readStore,
  type WebsiteCmsContent,
  type WebsiteCmsImageMediaIds,
  type WebsiteCmsPhotoKey,
} from '@/lib/admin-store';

type PhotoSlot = {
  key: WebsiteCmsPhotoKey;
  label: string;
  hint: string;
};

type CmsContentResponse = {
  body: string;
  updatedAt: string;
  version: number;
};

type UploadedHeroPhoto = {
  id: string;
  url: string;
};

type Feedback = {
  type: 'success' | 'error' | 'info';
  message: string;
};

const HERO_CMS_SLUG = 'homepage-hero';
const LEGACY_CMS_STORE_KEY = 'tour-ostad-cms-v1';

const PHOTO_SLOTS: PhotoSlot[] = [
  {
    key: 'heroBackgroundPhoto',
    label: 'Hero section background photo',
    hint: 'Full-width static background behind the homepage hero section.',
  },
  {
    key: 'heroMainPhoto',
    label: 'Alternate hero slideshow background',
    hint: 'Second full-width background image in the homepage hero slideshow.',
  },
  {
    key: 'floatingCardOnePhoto',
    label: 'Front photo #2 — Floating card (Left)',
    hint: 'Tilted top-left showcase card (default: Slow days in Sajek).',
  },
  {
    key: 'floatingCardTwoPhoto',
    label: 'Front photo #3 — Floating card (Right)',
    hint: 'Tilted bottom-right showcase card (default: Blue days in Saint Martin).',
  },
];

function isApiError(error: unknown): error is ApiError {
  if (!error || typeof error !== 'object' || !('error' in error)) return false;
  const payload = error.error;
  return (
    !!payload &&
    typeof payload === 'object' &&
    'code' in payload &&
    typeof payload.code === 'string' &&
    'message' in payload &&
    typeof payload.message === 'string'
  );
}

function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.error.message;
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred. Please try again.';
}

function getErrorCode(error: unknown): string | null {
  return isApiError(error) ? error.error.code : null;
}

function dataUrlToFile(dataUrl: string, fileName: string): File {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new Error('A previous browser image could not be uploaded.');
  const binary = window.atob(match[2]);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new File([bytes], fileName, { type: match[1] });
}

async function uploadHeroPhoto(file: File, slot: PhotoSlot): Promise<UploadedHeroPhoto> {
  const formData = new FormData();
  formData.set('file', file, file.name);
  formData.set('alt', slot.label);
  return apiFetch<UploadedHeroPhoto>('/admin/media', {
    method: 'POST',
    body: formData,
    forceLive: true,
    refreshSessionOnUnauthorized: true,
  });
}

export default function AdminCmsPage() {
  const { t } = useLanguage();
  const [cms, setCms] = useState<WebsiteCmsContent>(DEFAULT_CMS);
  const [imageMediaIds, setImageMediaIds] = useState<WebsiteCmsImageMediaIds>({});
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [hasDatabaseRecord, setHasDatabaseRecord] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    setFeedback(null);

    apiFetch<CmsContentResponse>(
      `/admin/cms/${HERO_CMS_SLUG}?lang=en`,
      {
        forceLive: true,
        refreshSessionOnUnauthorized: true,
        signal: controller.signal,
      },
    )
      .then((record) => {
        const saved = decodeWebsiteCmsBody(record.body);
        setCms({
          ...saved.content,
          updatedAt: new Date(record.updatedAt).toLocaleString(),
        });
        setImageMediaIds(saved.imageMediaIds);
        setHasDatabaseRecord(true);
        setFeedback({
          type: 'success',
          message: `Homepage hero loaded from the database (version ${record.version}).`,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (getErrorCode(error) === 'NOT_FOUND') {
          const legacyContent = readStore<Partial<WebsiteCmsContent> | null>(
            LEGACY_CMS_STORE_KEY,
            null,
          );
          const hasLegacyContent = !!legacyContent && Object.keys(legacyContent).length > 0;
          setCms({ ...DEFAULT_CMS, ...legacyContent });
          setImageMediaIds({});
          setHasDatabaseRecord(false);
          setFeedback({
            type: 'info',
            message: hasLegacyContent
              ? 'Your previous browser preview was imported. Save & publish to migrate it to MongoDB; future loads will use the database.'
              : 'No homepage hero record exists yet. Defaults are loaded; save to create and publish it in MongoDB.',
          });
          return;
        }
        const message = `Could not load homepage content: ${getErrorMessage(error)}`;
        setLoadError(message);
        setFeedback({ type: 'error', message });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [loadAttempt]);

  function updateField<K extends keyof WebsiteCmsContent>(
    key: K,
    value: WebsiteCmsContent[K],
  ) {
    setCms((prev) => ({ ...prev, [key]: value }));
    setFeedback(null);
  }

  async function handlePhotoChange(
    slotKey: PhotoSlot['key'],
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    const slot = PHOTO_SLOTS.find((item) => item.key === slotKey);
    if (!slot) {
      setFeedback({ type: 'error', message: 'The selected hero image slot is unavailable.' });
      return;
    }

    setBusySlot(slotKey);
    setFeedback(null);
    try {
      const uploaded = await uploadHeroPhoto(file, slot);
      setCms((prev) => ({ ...prev, [slotKey]: uploaded.url }));
      setImageMediaIds((prev) => ({ ...prev, [slotKey]: uploaded.id }));
      setFeedback({
        type: 'info',
        message: 'Photo uploaded to Cloudinary. Save & publish to update the homepage.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: `Photo upload failed: ${getErrorMessage(error)}`,
      });
    } finally {
      setBusySlot(null);
      event.target.value = '';
    }
  }

  async function persistCmsContent(
    content: WebsiteCmsContent,
    currentMediaIds: WebsiteCmsImageMediaIds,
  ) {
    setSaving(true);
    setFeedback({ type: 'info', message: 'Saving homepage content to the database…' });
    try {
      let nextContent = { ...content };
      let nextMediaIds = { ...currentMediaIds };
      for (const slot of PHOTO_SLOTS) {
        const photo = nextContent[slot.key];
        if (!photo.startsWith('data:')) continue;
        setBusySlot(slot.key);
        setFeedback({
          type: 'info',
          message: `Uploading a previous browser-saved ${slot.label.toLowerCase()} to Cloudinary…`,
        });
        const uploaded = await uploadHeroPhoto(
          dataUrlToFile(photo, `${slot.key}.jpg`),
          slot,
        );
        nextContent = { ...nextContent, [slot.key]: uploaded.url };
        nextMediaIds = { ...nextMediaIds, [slot.key]: uploaded.id };
        setCms(nextContent);
        setImageMediaIds(nextMediaIds);
      }

      const timestampedContent = {
        ...nextContent,
        updatedAt: new Date().toISOString(),
      };
      const body = encodeWebsiteCmsBody(timestampedContent, nextMediaIds);
      if (body.length > 50_000) {
        throw new Error('Hero content is too large to save. Shorten the text and try again.');
      }

      const cmsFields = {
        title: 'Homepage hero',
        body,
        status: 'Published',
        mediaIds: [...new Set(Object.values(nextMediaIds))],
      };
      const saved = hasDatabaseRecord
        ? await apiFetch<CmsContentResponse>(
            `/admin/cms/${HERO_CMS_SLUG}?lang=en`,
            {
              method: 'PATCH',
              body: JSON.stringify(cmsFields),
              forceLive: true,
              refreshSessionOnUnauthorized: true,
            },
          )
        : await apiFetch<CmsContentResponse>('/admin/cms', {
            method: 'POST',
            body: JSON.stringify({
              slug: HERO_CMS_SLUG,
              contentType: 'Home',
              language: 'en',
              ...cmsFields,
              displayOrder: 0,
            }),
            forceLive: true,
            refreshSessionOnUnauthorized: true,
          });

      const savedContent = decodeWebsiteCmsBody(saved.body);
      setCms({
        ...savedContent.content,
        updatedAt: new Date(saved.updatedAt).toLocaleString(),
      });
      setImageMediaIds(savedContent.imageMediaIds);
      setHasDatabaseRecord(true);
      setFeedback({
        type: 'success',
        message: `Homepage hero saved and published to the database (version ${saved.version}).`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: `Could not save homepage content: ${getErrorMessage(error)}`,
      });
    } finally {
      setBusySlot(null);
      setSaving(false);
    }
  }

  async function handlePublish(event: FormEvent) {
    event.preventDefault();
    await persistCmsContent(cms, imageMediaIds);
  }

  function handleResetDefaults() {
    setCms(DEFAULT_CMS);
    setImageMediaIds({});
    void persistCmsContent(DEFAULT_CMS, {});
  }

  return (
    <AdminShell
      eyebrow="Database-backed Homepage Hero Editor"
      title="Homepage hero editor"
      subtitle="Edit and publish homepage text, links, and photos for all visitors."
      heroAction={
        <Link href="/" className="admin-hero-cta">
          {t('Preview live homepage ↗')}
        </Link>
      }
    >
      <p className="admin-section-note" role="note">
        {t('Hero content is stored in MongoDB. Uploaded photos use Cloudinary; click Save & publish to make your changes live.')}
      </p>
      {loading && <p role="status">{t('Loading homepage content from the database…')}</p>}
      {feedback && (
        <p
          className={`admin-toast${feedback.type === 'error' ? ' is-error' : ''}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.type === 'success' ? '✓ ' : ''}{feedback.message}
        </p>
      )}
      {loadError && (
        <button
          type="button"
          className="soft-button"
          onClick={() => setLoadAttempt((attempt) => attempt + 1)}
        >
          {t('Retry loading')}
        </button>
      )}

      <form onSubmit={handlePublish} style={{ display: 'grid', gap: 20 }}>
        {/* Live Mini Hero Preview */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Live preview')}</div>
              <h2>{t('Homepage hero snapshot')}</h2>
              <p>{cms.updatedAt}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="primary-button"
                disabled={loading || saving || !!loadError || !!busySlot}
              >
                {saving ? t('Saving…') : t('Save & publish')}
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={handleResetDefaults}
                disabled={loading || saving || !!loadError || !!busySlot}
              >
                {t('Reset defaults')}
              </button>
            </div>
          </div>

          <div className="cms-live-preview">
            <img
              src={cms.heroBackgroundPhoto}
              alt=""
              className="cms-live-preview-bg"
            />
            <div className="cms-live-preview-copy">
              <span className="admin-badge is-teal" style={{ width: 'fit-content' }}>
                ✦ {cms.heroEyebrow}
              </span>
              <h3
                style={{
                  margin: 0,
                  fontFamily: "'Fredoka', sans-serif",
                  fontSize: 'clamp(20px, 2.8vw, 30px)',
                  lineHeight: 1.08,
                }}
              >
                {cms.heroHeadlineStart}{' '}
                <span style={{ color: '#e63946' }}>
                  {cms.heroHeadlineHighlight}
                </span>{' '}
                {cms.heroHeadlineEnd}
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#334e4c' }}>
                {cms.heroSubtitle}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <span className="admin-badge is-teal">{cms.heroPrimaryCta}</span>
                <span className="admin-badge is-sky">{cms.heroSecondaryCta}</span>
                <span className="admin-badge">
                  ↗ {cms.heroRatingScore} {cms.heroRatingText}
                </span>
                <span className="admin-badge is-sky">
                  {cms.heroStampLine1} · {cms.heroStampLine2} · {cms.heroStampLine3}
                </span>
                <span className="admin-badge is-sky">
                  {cms.heroArtTop} {cms.heroArtBottom}
                </span>
              </div>
            </div>

            <div className="cms-live-preview-cards">
              {[
                {
                  src: cms.floatingCardOnePhoto,
                  cap: `${cms.floatingCardOneTop} ${cms.floatingCardOneBottom}`,
                },
                {
                  src: cms.floatingCardTwoPhoto,
                  cap: `${cms.floatingCardTwoTop} ${cms.floatingCardTwoBottom}`,
                },
              ].map((card, i) => (
                <div
                  key={i}
                  style={{
                    borderRadius: 14,
                    overflow: 'hidden',
                    border: '3px solid #fff',
                    boxShadow: '0 10px 22px rgba(7, 45, 40, 0.16)',
                    background: '#fff',
                  }}
                >
                  <img
                    src={card.src}
                    alt=""
                    style={{
                      width: '100%',
                      height: 112,
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                  <div
                    style={{
                      padding: '6px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--ink)',
                    }}
                  >
                    {card.cap}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="admin-card" id="hero-editor">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('01 · Visual assets')}
              </div>
              <h2>{t('Hero slideshow & showcase photos')}</h2>
            </div>
          </div>

          <div className="admin-form-grid">
            {PHOTO_SLOTS.map((slot) => (
              <div
                key={slot.key}
                style={{
                  padding: 16,
                  borderRadius: 16,
                  border: '1px solid #dcece7',
                  background: '#fbfdfc',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div>
                  <strong style={{ fontSize: 14, display: 'block' }}>
                    {slot.label}
                  </strong>
                  <small style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {slot.hint}
                  </small>
                </div>

                <img
                  src={cms[slot.key]}
                  alt={slot.label}
                  style={{
                    width: '100%',
                    height: 150,
                    objectFit: 'cover',
                    borderRadius: 12,
                    border: '1px solid #d5e8e2',
                    display: 'block',
                  }}
                />

                <label className="admin-upload-zone" style={{ padding: 12 }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={loading || saving || !!loadError || !!busySlot}
                    onChange={(e) => handlePhotoChange(slot.key, e)}
                  />
                  <strong>
                    {busySlot === slot.key
                      ? 'Uploading to Cloudinary…'
                      : '↑ Upload replacement photo (JPEG, PNG, WebP, or AVIF; max 5 MB)'}
                  </strong>
                </label>
              </div>
            ))}
          </div>
        </section>

        {/* Card 2: Hero Captions, Headlines & Floating Card Text */}
        <section className="admin-card" id="hero-copy">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('02 · Hero copy & captions')}
              </div>
              <h2>{t('Rewrite homepage hero texts & floating card captions')}</h2>
            </div>
          </div>

          <div className="admin-form-grid">
            <label className="admin-field is-full">
              <span>Eyebrow tagline</span>
              <input
                value={cms.heroEyebrow}
                placeholder="e.g. Small-group trips, thoughtfully planned"
                onChange={(e) => updateField('heroEyebrow', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Headline start</span>
              <input
                value={cms.heroHeadlineStart}
                placeholder="e.g. Ready to"
                onChange={(e) =>
                  updateField('heroHeadlineStart', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Highlighted accent word</span>
              <input
                value={cms.heroHeadlineHighlight}
                placeholder="e.g. explore"
                onChange={(e) =>
                  updateField('heroHeadlineHighlight', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Headline ending</span>
              <input
                value={cms.heroHeadlineEnd}
                placeholder="e.g. Bangladesh?"
                onChange={(e) => updateField('heroHeadlineEnd', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Trust rating score</span>
              <input
                value={cms.heroRatingScore}
                placeholder="e.g. 4.9/5"
                onChange={(e) => updateField('heroRatingScore', e.target.value)}
              />
            </label>

            <label className="admin-field is-full">
              <span>Hero description paragraph</span>
              <textarea
                rows={2}
                value={cms.heroSubtitle}
                placeholder="Describe the tours and experiences guests can discover."
                onChange={(e) => updateField('heroSubtitle', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Primary CTA button label</span>
              <input
                value={cms.heroPrimaryCta}
                placeholder="e.g. Explore tours"
                onChange={(e) => updateField('heroPrimaryCta', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Primary CTA destination</span>
              <select
                value={cms.heroPrimaryCtaUrl}
                onChange={(e) => updateField('heroPrimaryCtaUrl', e.target.value)}
              >
                <option value="/catalog">Tour catalog</option>
                <option value="/custom-tour">Custom tour request</option>
                <option value="/about">About Tour Ostad</option>
                <option value="/contact">Contact</option>
              </select>
            </label>

            <label className="admin-field">
              <span>Secondary CTA button label</span>
              <input
                value={cms.heroSecondaryCta}
                placeholder="e.g. Plan your trip"
                onChange={(e) =>
                  updateField('heroSecondaryCta', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Secondary CTA destination</span>
              <select
                value={cms.heroSecondaryCtaUrl}
                onChange={(e) =>
                  updateField('heroSecondaryCtaUrl', e.target.value)
                }
              >
                <option value="/catalog">Tour catalog</option>
                <option value="/custom-tour">Custom tour request</option>
                <option value="/about">About Tour Ostad</option>
                <option value="/contact">Contact</option>
              </select>
            </label>

            <label className="admin-field is-full">
              <span>Trust rating note</span>
              <input
                value={cms.heroRatingText}
                placeholder="e.g. Loved by 1,200+ travelers"
                onChange={(e) => updateField('heroRatingText', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero stamp — Line 1</span>
              <input
                value={cms.heroStampLine1}
                placeholder="e.g. GOOD"
                onChange={(e) => updateField('heroStampLine1', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero stamp — Line 2</span>
              <input
                value={cms.heroStampLine2}
                placeholder="e.g. TRIPS"
                onChange={(e) => updateField('heroStampLine2', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero stamp — Line 3</span>
              <input
                value={cms.heroStampLine3}
                placeholder="e.g. ONLY"
                onChange={(e) => updateField('heroStampLine3', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero art banner (Top word)</span>
              <input
                value={cms.heroArtTop}
                placeholder="e.g. Find your"
                onChange={(e) => updateField('heroArtTop', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero art banner (Bottom word)</span>
              <input
                value={cms.heroArtBottom}
                placeholder="e.g. next story"
                onChange={(e) => updateField('heroArtBottom', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Floating card #1 — Line 1</span>
              <input
                value={cms.floatingCardOneTop}
                placeholder="e.g. 4.9/5 average rating"
                onChange={(e) =>
                  updateField('floatingCardOneTop', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #1 — Line 2</span>
              <input
                value={cms.floatingCardOneBottom}
                placeholder="e.g. From 1,200+ guest reviews"
                onChange={(e) =>
                  updateField('floatingCardOneBottom', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #2 — Line 1</span>
              <input
                value={cms.floatingCardTwoTop}
                placeholder="e.g. Small groups"
                onChange={(e) =>
                  updateField('floatingCardTwoTop', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #2 — Line 2</span>
              <input
                value={cms.floatingCardTwoBottom}
                placeholder="e.g. Local guides, real stories"
                onChange={(e) =>
                  updateField('floatingCardTwoBottom', e.target.value)
                }
              />
            </label>
          </div>
        </section>

        {/* Card 3: Brand Story Band Copy */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('03 · Brand story band')}
              </div>
              <h2>{t('Homepage story section copy')}</h2>
            </div>
          </div>

          <div className="admin-form-grid">
            <label className="admin-field">
              <span>Story eyebrow</span>
              <input
                value={cms.storyEyebrow}
                placeholder="e.g. Our story"
                onChange={(e) => updateField('storyEyebrow', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>Story headline</span>
              <input
                value={cms.storyHeadline}
                placeholder="e.g. Travel a little deeper"
                onChange={(e) => updateField('storyHeadline', e.target.value)}
              />
            </label>
            <label className="admin-field is-full">
              <span>Story paragraph</span>
              <textarea
                rows={3}
                value={cms.storyCopy}
                placeholder="Share what makes your tours and local experiences special."
                onChange={(e) => updateField('storyCopy', e.target.value)}
              />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="primary-button"
              disabled={loading || saving || !!loadError || !!busySlot}
            >
              {saving ? t('Saving…') : t('Save all changes')}
            </button>
            <button
              type="button"
              className="soft-button"
              onClick={handleResetDefaults}
              disabled={loading || saving || !!loadError || !!busySlot}
            >
              {t('Restore default hero & copy')}
            </button>
          </div>
        </section>
      </form>
    </AdminShell>
  );
}
