'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import {
  compressImageFile,
  DEFAULT_CMS,
  readStore,
  STORE_KEYS,
  writeStore,
  type WebsiteCmsContent,
} from '@/lib/admin-store';

type PhotoSlot = {
  key:
    | 'heroBackgroundPhoto'
    | 'heroMainPhoto'
    | 'floatingCardOnePhoto'
    | 'floatingCardTwoPhoto';
  label: string;
  hint: string;
};

const PHOTO_SLOTS: PhotoSlot[] = [
  {
    key: 'heroBackgroundPhoto',
    label: 'Hero section background photo',
    hint: 'Full-width static background behind the homepage hero section.',
  },
  {
    key: 'heroMainPhoto',
    label: 'Front photo #1 — Main hero showcase',
    hint: 'Primary arched photo displayed prominently on the right side of the hero.',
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

export default function AdminCmsPage() {
  const { t } = useLanguage();
  const [cms, setCms] = useState<WebsiteCmsContent>(DEFAULT_CMS);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setCms({
      ...DEFAULT_CMS,
      ...readStore<Partial<WebsiteCmsContent>>(STORE_KEYS.cms, DEFAULT_CMS),
    });
  }, []);

  function updateField<K extends keyof WebsiteCmsContent>(
    key: K,
    value: WebsiteCmsContent[K],
  ) {
    setCms((prev) => ({ ...prev, [key]: value }));
    setToast('');
  }

  async function handlePhotoChange(
    slotKey: PhotoSlot['key'],
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusySlot(slotKey);
    try {
      const dataUrl = await compressImageFile(file, 1300, 0.8);
      setCms((prev) => {
        const next = {
          ...prev,
          [slotKey]: dataUrl,
          updatedAt: new Date().toLocaleString(),
        };
        writeStore(STORE_KEYS.cms, next);
        return next;
      });
      setToast('Photo saved in this browser only; it has not been synced to MongoDB.');
    } catch {
      setToast('Could not read the selected image file.');
    } finally {
      setBusySlot(null);
      event.target.value = '';
    }
  }

  function handlePublish(event: FormEvent) {
    event.preventDefault();
    const next: WebsiteCmsContent = {
      ...DEFAULT_CMS,
      ...cms,
      updatedAt: new Date().toLocaleString(),
    };
    setCms(next);
    writeStore(STORE_KEYS.cms, next);
    setToast('Homepage preview saved in this browser only; it is not published across devices.');
  }

  function handleResetDefaults() {
    setCms(DEFAULT_CMS);
    writeStore(STORE_KEYS.cms, DEFAULT_CMS);
    setToast('Browser-local homepage preview restored to Tour Ostad defaults.');
  }

  return (
    <AdminShell
      eyebrow="Browser-local Homepage Preview Editor"
      title="Content & CMS studio"
      subtitle="Edit the homepage preview in this browser. This editor is not connected to the MongoDB CMS yet, so changes do not sync across devices."
      heroAction={
        <Link href="/" className="admin-hero-cta">
          {t('Preview live homepage ↗')}
        </Link>
      }
    >
      <p className="admin-section-note" role="note">
        {t('This editor currently saves to browser storage only. The changes are not database-backed or published for other visitors.')}
      </p>
      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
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
              <button type="submit" className="primary-button">
                {t('Save browser preview')}
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={handleResetDefaults}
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
              </div>
            </div>

            <div className="cms-live-preview-cards">
              {[
                {
                  src: cms.heroMainPhoto,
                  cap: `${cms.heroArtTop} ${cms.heroArtBottom}`,
                },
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

        {/* Card 1: Direct Hero Background & 3 Front Photos Uploader */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('01 · Visual assets')}
              </div>
              <h2>{t('Hero background & 3 front showcase photos')}</h2>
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
                    accept="image/*"
                    onChange={(e) => handlePhotoChange(slot.key, e)}
                  />
                  <strong>
                    {busySlot === slot.key
                      ? 'Uploading photo...'
                      : '↑ Upload replacement photo (JPG/PNG/WebP)'}
                  </strong>
                </label>
              </div>
            ))}
          </div>
        </section>

        {/* Card 2: Hero Captions, Headlines & Floating Card Text */}
        <section className="admin-card">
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
                onChange={(e) => updateField('heroEyebrow', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Headline start</span>
              <input
                value={cms.heroHeadlineStart}
                onChange={(e) =>
                  updateField('heroHeadlineStart', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Highlighted accent word</span>
              <input
                value={cms.heroHeadlineHighlight}
                onChange={(e) =>
                  updateField('heroHeadlineHighlight', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Headline ending</span>
              <input
                value={cms.heroHeadlineEnd}
                onChange={(e) => updateField('heroHeadlineEnd', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Trust rating score</span>
              <input
                value={cms.heroRatingScore}
                onChange={(e) => updateField('heroRatingScore', e.target.value)}
              />
            </label>

            <label className="admin-field is-full">
              <span>Hero description paragraph</span>
              <textarea
                rows={2}
                value={cms.heroSubtitle}
                onChange={(e) => updateField('heroSubtitle', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Primary CTA button label</span>
              <input
                value={cms.heroPrimaryCta}
                onChange={(e) => updateField('heroPrimaryCta', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Secondary CTA button label</span>
              <input
                value={cms.heroSecondaryCta}
                onChange={(e) =>
                  updateField('heroSecondaryCta', e.target.value)
                }
              />
            </label>

            <label className="admin-field is-full">
              <span>Trust rating note</span>
              <input
                value={cms.heroRatingText}
                onChange={(e) => updateField('heroRatingText', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero art banner (Top word)</span>
              <input
                value={cms.heroArtTop}
                onChange={(e) => updateField('heroArtTop', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Hero art banner (Bottom word)</span>
              <input
                value={cms.heroArtBottom}
                onChange={(e) => updateField('heroArtBottom', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Floating card #1 — Line 1</span>
              <input
                value={cms.floatingCardOneTop}
                onChange={(e) =>
                  updateField('floatingCardOneTop', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #1 — Line 2</span>
              <input
                value={cms.floatingCardOneBottom}
                onChange={(e) =>
                  updateField('floatingCardOneBottom', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #2 — Line 1</span>
              <input
                value={cms.floatingCardTwoTop}
                onChange={(e) =>
                  updateField('floatingCardTwoTop', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>Floating card #2 — Line 2</span>
              <input
                value={cms.floatingCardTwoBottom}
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
                onChange={(e) => updateField('storyEyebrow', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>Story headline</span>
              <input
                value={cms.storyHeadline}
                onChange={(e) => updateField('storyHeadline', e.target.value)}
              />
            </label>
            <label className="admin-field is-full">
              <span>Story paragraph</span>
              <textarea
                rows={3}
                value={cms.storyCopy}
                onChange={(e) => updateField('storyCopy', e.target.value)}
              />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="primary-button">
              {t('Save all local changes')}
            </button>
            <button
              type="button"
              className="soft-button"
              onClick={handleResetDefaults}
            >
              {t('Restore default hero & copy')}
            </button>
          </div>
        </section>
      </form>
    </AdminShell>
  );
}
