'use client';

import './tours-studio.css';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { LivePackageManager } from '@/components/live-package-manager';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  compressImageFile,
  DEFAULT_ADMIN_TOURS,
  DEFAULT_HISTORY,
  pushAdminNotification,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminItineraryDay,
  type AdminTourPackage,
  type TourHistoryRecord,
} from '@/lib/admin-store';

function createEmptyPackage(): AdminTourPackage {
  const id = `pkg-${Date.now()}`;
  return {
    id,
    slug: `tour-${Date.now()}`,
    title: '',
    destination: '',
    durationDays: 2,
    difficulty: 'easy',
    tag: 'New route',
    description: '',
    startingPrice: 7500,
    adultPrice: 7500,
    childPrice: 5500,
    infantPrice: 0,
    coverImage: '/assets/sajek-card.png',
    galleryImages: ['/assets/sajek-card.png'],
    departureId: `dep-${Date.now()}`,
    departureDate: '2027-01-15',
    endDate: '2027-01-16',
    meetingPoint: 'Dhanmondi, Dhaka',
    capacity: 14,
    seatsLeft: 14,
    status: 'Published',
    inclusions: ['AC transport', 'Accommodation', 'Breakfast and dinner', 'Local guide'],
    exclusions: ['Personal shopping', 'Travel insurance'],
    itinerary: [
      {
        day: 'DAY 01',
        title: 'Arrival & orientation',
        body: 'Meet the group, depart smoothly, and settle into the destination.',
        pace: 'Departure & arrival',
        staffNote: 'Verify headcount and confirm transport briefing before departure.',
        slots: [
          {
            time: '07:00',
            window: 'Morning',
            activity: 'Guest check-in at meeting point and departure.',
          },
          {
            time: '16:30',
            window: 'Evening',
            activity: 'Check into stay and sunset welcome walk.',
          },
          {
            time: '21:00',
            window: 'Night',
            activity: 'Dinner and rest at the accommodation.',
          },
        ],
      },
      {
        day: 'DAY 02',
        title: 'Explore & return home',
        body: 'Morning guided exploration followed by a relaxed return drive.',
        pace: 'Exploration & return',
        staffNote: 'Inspect rooms for left items before return departure.',
        slots: [
          {
            time: '08:00',
            window: 'Morning',
            activity: 'Local breakfast and signature viewpoint visit.',
          },
          {
            time: '19:30',
            window: 'Evening',
            activity: 'Safe arrival at drop-off point.',
          },
          {
            time: '21:00',
            window: 'Night',
            activity: 'Settle in for the night after the return journey.',
          },
        ],
      },
    ],
  };
}

export default function AdminToursPage() {
  return !USE_MOCK_API ? (
    <LivePackageManager />
  ) : (
    <DemoAdminToursPage />
  );
}

function DemoAdminToursPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [tours, setTours] = useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminTourPackage>(createEmptyPackage());
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setTours(readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS));
    if (new URLSearchParams(window.location.search).get('create') === '1') {
      const fresh = createEmptyPackage();
      setEditingId(null);
      setDraft(fresh);
      setInclusionsText(fresh.inclusions.join('\n'));
      setExclusionsText(fresh.exclusions.join('\n'));
      setShowForm(true);
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname,
      );
    }
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePackageForm();
      }
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [showForm]);

  function closePackageForm() {
    setShowForm(false);
    setEditingId(null);
  }

  function openNewPackage() {
    const fresh = createEmptyPackage();
    setEditingId(null);
    setDraft(fresh);
    setInclusionsText(fresh.inclusions.join('\n'));
    setExclusionsText(fresh.exclusions.join('\n'));
    setShowForm(true);
    setToast('');
  }

  function openEditPackage(pkg: AdminTourPackage) {
    setEditingId(pkg.id);
    setDraft(JSON.parse(JSON.stringify(pkg)) as AdminTourPackage);
    setInclusionsText(pkg.inclusions.join('\n'));
    setExclusionsText(pkg.exclusions.join('\n'));
    setShowForm(true);
    setToast('');
  }

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.slice(0, 8).map((file) => compressImageFile(file, 1100, 0.78)),
      );
      setDraft((prev) => {
        const merged = [...prev.galleryImages, ...uploaded];
        return {
          ...prev,
          coverImage: prev.coverImage || merged[0] || '/assets/sajek-card.png',
          galleryImages: merged,
        };
      });
      setToast(`Uploaded ${uploaded.length} photo${uploaded.length === 1 ? '' : 's'} into package gallery.`);
    } catch {
      setToast('Could not process one or more image files.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  }

  function setCoverPhoto(src: string) {
    setDraft((prev) => ({ ...prev, coverImage: src }));
  }

  function removePhoto(index: number) {
    setDraft((prev) => {
      const nextGallery = prev.galleryImages.filter((_, i) => i !== index);
      const removed = prev.galleryImages[index];
      const nextCover =
        prev.coverImage === removed
          ? nextGallery[0] || '/assets/sajek-card.png'
          : prev.coverImage;
      return { ...prev, galleryImages: nextGallery, coverImage: nextCover };
    });
  }

  // Itinerary Day CRUD
  function addItineraryDay() {
    setDraft((prev) => {
      const num = prev.itinerary.length + 1;
      const newDay: AdminItineraryDay = {
        day: `DAY ${String(num).padStart(2, '0')}`,
        title: `Day ${num} experience`,
        body: 'Describe the main highlights and rhythm for this day.',
        pace: 'Guided exploration',
        staffNote: 'Confirm guest headcount and meal timing.',
        slots: [
          {
            time: '08:30',
            window: 'Morning',
            activity: 'Breakfast and morning departure.',
          },
          {
            time: '21:00',
            window: 'Night',
            activity: 'Dinner and rest at the accommodation.',
          },
        ],
      };
      return {
        ...prev,
        durationDays: num,
        itinerary: [...prev.itinerary, newDay],
      };
    });
  }

  function updateItineraryDay(
    dayIdx: number,
    patch: Partial<AdminItineraryDay>,
  ) {
    setDraft((prev) => ({
      ...prev,
      itinerary: prev.itinerary.map((d, i) =>
        i === dayIdx ? { ...d, ...patch } : d,
      ),
    }));
  }

  function removeItineraryDay(dayIdx: number) {
    setDraft((prev) => {
      const next = prev.itinerary
        .filter((_, i) => i !== dayIdx)
        .map((d, i) => ({
          ...d,
          day: `DAY ${String(i + 1).padStart(2, '0')}`,
        }));
      return {
        ...prev,
        durationDays: Math.max(1, next.length),
        itinerary: next,
      };
    });
  }

  function addSlot(dayIdx: number) {
    setDraft((prev) => ({
      ...prev,
      itinerary: prev.itinerary.map((d, i) =>
        i === dayIdx
          ? {
              ...d,
              slots: [
                ...d.slots,
                { time: '13:00', window: 'Midday', activity: '' },
              ],
            }
          : d,
      ),
    }));
  }

  function updateSlot(
    dayIdx: number,
    slotIdx: number,
    field: 'time' | 'window' | 'activity',
    value: string,
  ) {
    setDraft((prev) => ({
      ...prev,
      itinerary: prev.itinerary.map((d, i) =>
        i === dayIdx
          ? {
              ...d,
              slots: d.slots.map((s, si) =>
                si === slotIdx ? { ...s, [field]: value } : s,
              ),
            }
          : d,
      ),
    }));
  }

  function removeSlot(dayIdx: number, slotIdx: number) {
    setDraft((prev) => ({
      ...prev,
      itinerary: prev.itinerary.map((d, i) =>
        i === dayIdx
          ? { ...d, slots: d.slots.filter((_, si) => si !== slotIdx) }
          : d,
      ),
    }));
  }

  function handleSavePackage(event: FormEvent) {
    event.preventDefault();
    const cleanedTitle = draft.title.trim();
    if (!cleanedTitle) return;
    const slug =
      editingId && draft.slug
        ? draft.slug
        : cleanedTitle
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || `tour-${Date.now()}`;

    const finalPkg: AdminTourPackage = {
      ...draft,
      title: cleanedTitle,
      slug,
      startingPrice: Number(draft.adultPrice) || Number(draft.startingPrice),
      adultPrice: Number(draft.adultPrice) || 0,
      childPrice: Number(draft.childPrice) || 0,
      infantPrice: Number(draft.infantPrice) || 0,
      durationDays: Math.max(1, draft.itinerary.length || draft.durationDays),
      capacity: Math.max(1, Number(draft.capacity) || 12),
      seatsLeft: Math.min(
        Math.max(0, Number(draft.seatsLeft)),
        Math.max(1, Number(draft.capacity) || 12),
      ),
      inclusions: inclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      exclusions: exclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      galleryImages:
        draft.galleryImages.length > 0
          ? draft.galleryImages
          : [draft.coverImage || '/assets/sajek-card.png'],
    };

    const next = editingId
      ? tours.map((item) => (item.id === editingId ? finalPkg : item))
      : [finalPkg, ...tours];
    setTours(next);
    writeStore(STORE_KEYS.tours, next);
    pushAdminNotification({
      category: 'Tours & Operations',
      severity: 'success',
      icon: '✦',
      title: editingId
        ? `Tour package updated: ${finalPkg.title}`
        : `New tour package published: ${finalPkg.title}`,
      body: `${finalPkg.destination} · ${finalPkg.durationDays} days · ${finalPkg.galleryImages.length} photos · ${finalPkg.itinerary.length} itinerary days (${finalPkg.departureDate}).`,
      actor: 'Tours & Departures',
      actionLabel: 'Manage tours →',
      actionHref: '/admin/tours',
    });
    setShowForm(false);
    setEditingId(null);
    setToast(
      editingId
        ? `Updated "${finalPkg.title}" with ${finalPkg.galleryImages.length} photos and ${finalPkg.itinerary.length} itinerary days.`
        : `Created & published "${finalPkg.title}" with ${finalPkg.galleryImages.length} photos and ${finalPkg.itinerary.length} itinerary days.`,
    );
  }

  function confirmDeleteTour(id: string) {
    const target = tours.find((t) => t.id === id);
    const next = tours.filter((t) => t.id !== id);
    setTours(next);
    writeStore(STORE_KEYS.tours, next);
    setDeletingId(null);
    if (editingId === id) {
      setShowForm(false);
      setEditingId(null);
    }
    if (target) setToast(`Deleted tour package "${target.title}".`);
  }

  function archiveToHistory(pkg: AdminTourPackage) {
    const currentHistory = readStore<TourHistoryRecord[]>(
      STORE_KEYS.history,
      DEFAULT_HISTORY,
    );
    const served = Math.max(0, pkg.capacity - pkg.seatsLeft);
    const archivedRecord: TourHistoryRecord = {
      id: `hist-${Date.now()}`,
      tourTitle: pkg.title,
      destination: pkg.destination,
      departureDate: pkg.departureDate,
      endDate: pkg.endDate,
      durationDays: pkg.durationDays,
      travellersServed: served,
      capacity: pkg.capacity,
      revenueBdt: served * pkg.adultPrice,
      leadGuide: 'Rafi Ahmed',
      rating: 4.9,
      status: 'Completed',
      incidentsCount: 0,
      coverImage: pkg.coverImage,
      highlights: pkg.itinerary.map((d) => `${d.day}: ${d.title}`),
      postTripSummary: `Archived from active departures on ${new Date().toISOString().slice(0, 10)}. ${served} travellers completed ${pkg.title}.`,
      settlementRef: `STL-${Date.now().toString().slice(-6)}`,
    };
    writeStore(STORE_KEYS.history, [archivedRecord, ...currentHistory]);
    setToast(`Archived "${pkg.title}" into Tour History!`);
  }

  const publishedCount = tours.filter((t) => t.status === 'Published').length;
  const totalSeats = tours.reduce((s, t) => s + t.capacity, 0);
  const totalFilled = tours.reduce(
    (s, t) => s + Math.max(0, t.capacity - t.seatsLeft),
    0,
  );
  const totalDays = tours.reduce((s, t) => s + t.itinerary.length, 0);

  return (
    <AdminShell
      eyebrow="Package & Itinerary Builder"
      title="Tours & departures"
      subtitle="Create and edit tour packages, upload multi-photo galleries (JPG/PNG/WebP), and build full day-by-day itineraries synced with your staff panel."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={() => (showForm ? closePackageForm() : openNewPackage())}
        >
          {showForm ? t('× Close builder') : t('+ Add package / tour')}
        </button>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Tour packages')}</span>
            <span className="admin-kpi-icon tone-teal">✦</span>
          </div>
          <strong>{localizeDigits(tours.length)}</strong>
          <small>
            {localizeDigits(publishedCount)} {t('published live')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total seat capacity')}</span>
            <span className="admin-kpi-icon tone-sky">♧</span>
          </div>
          <strong>{localizeDigits(totalSeats)}</strong>
          <small>
            {localizeDigits(totalFilled)} {t('booked')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Itinerary days built')}</span>
            <span className="admin-kpi-icon tone-mint">◷</span>
          </div>
          <strong>{localizeDigits(totalDays)}</strong>
          <small>{t('Synced with Staff Tour Itinerary')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Gallery photos')}</span>
            <span className="admin-kpi-icon tone-amber">❖</span>
          </div>
          <strong>
            {localizeDigits(
              tours.reduce((s, item) => s + item.galleryImages.length, 0),
            )}
          </strong>
          <small>{t('Cover & showcase assets')}</small>
        </div>
      </div>

      {/* Toolbar (preserves .admin-toolbar button contract) */}
      <div className="admin-toolbar">
        <span className="admin-badge is-teal">
          {localizeDigits(tours.length)} {t('Tour packages')} ·{' '}
          {localizeDigits(publishedCount)} {t('Published')}
        </span>
        <button
          type="button"
          className="primary-button"
          onClick={() => (showForm ? closePackageForm() : openNewPackage())}
        >
          {showForm ? t('Close package builder') : t('+ Add package / tour')}
        </button>
      </div>

      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}

      {showForm && (
        <div
          className="admin-modal-backdrop tour-studio-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closePackageForm();
            }
          }}
        >
          <div
            className="admin-modal is-wide tour-studio-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-studio-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  {editingId ? 'Edit tour package' : 'New tour package'}
                </span>
                <h3 id="tour-studio-modal-title">
                  {editingId
                    ? `Editing: ${draft.title}`
                    : 'Create tour package, photos & day-by-day itinerary'}
                </h3>
                <p>
                  Changes saved here automatically update the tour catalog and
                  Staff Panel itinerary run-sheet.
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close tour package form"
                onClick={closePackageForm}
              >
                ×
              </button>
            </div>

            <form
              className="tour-studio-form admin-form tour-studio-modal-form"
              onSubmit={handleSavePackage}
            >

              {/* Step 1: Core Details & Pricing */}
              <div className="tour-studio-section">
                <div className="tour-studio-step">
                  <span>01</span>
                  <h3>Package details, dates &amp; pricing</h3>
                </div>

                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Package title</span>
                    <input
                      required
                      autoFocus
                      value={draft.title}
                      placeholder="e.g. Bandarban Cloud Lines"
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, title: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Destination</span>
                    <input
                      required
                      value={draft.destination}
                      placeholder="e.g. Bandarban"
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, destination: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Highlight badge / tag</span>
                    <input
                      value={draft.tag}
                      placeholder="e.g. Most loved, Beach days, Fresh pick"
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, tag: e.target.value }))
                      }
                    />
                  </label>

                  <div className="admin-field admin-dropdown-field">
                    <span>Difficulty / pace</span>
                    <StyledDropdown
                      label="Difficulty"
                      value={draft.difficulty}
                      options={['easy', 'moderate', 'challenging']}
                      onChange={(val) =>
                        setDraft((p) => ({
                          ...p,
                          difficulty: val as AdminTourPackage['difficulty'],
                        }))
                      }
                    />
                  </div>

                  <label className="admin-field">
                    <span>Adult price (BDT)</span>
                    <input
                      type="number"
                      min="0"
                      required
                      value={draft.adultPrice}
                      placeholder="e.g. 12000"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          adultPrice: Number(e.target.value),
                          startingPrice: Number(e.target.value),
                        }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Child price (BDT)</span>
                    <input
                      type="number"
                      min="0"
                      value={draft.childPrice}
                      placeholder="e.g. 8000"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          childPrice: Number(e.target.value),
                        }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Departure date</span>
                    <input
                      type="date"
                      required
                      value={draft.departureDate}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, departureDate: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Return date</span>
                    <input
                      type="date"
                      required
                      value={draft.endDate}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, endDate: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Meeting point</span>
                    <input
                      required
                      value={draft.meetingPoint}
                      placeholder="e.g. Dhanmondi, Dhaka"
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, meetingPoint: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Seat capacity</span>
                    <input
                      type="number"
                      min="1"
                      required
                      value={draft.capacity}
                      placeholder="e.g. 12"
                      onChange={(e) => {
                        const cap = Math.max(1, Number(e.target.value));
                        setDraft((p) => ({
                          ...p,
                          capacity: cap,
                          seatsLeft: editingId ? Math.min(p.seatsLeft, cap) : cap,
                        }));
                      }}
                    />
                  </label>

                  <div className="admin-field admin-dropdown-field">
                    <span>Publish status</span>
                    <StyledDropdown
                      label="Publish status"
                      value={draft.status}
                      options={['Published', 'Draft', 'Archived']}
                      onChange={(val) =>
                        setDraft((p) => ({
                          ...p,
                          status: val as AdminTourPackage['status'],
                        }))
                      }
                    />
                  </div>

                  <label className="admin-field">
                    <span>Open seats remaining</span>
                    <input
                      type="number"
                      min="0"
                      max={draft.capacity}
                      value={draft.seatsLeft}
                      placeholder="e.g. 12"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          seatsLeft: Number(e.target.value),
                        }))
                      }
                    />
                  </label>

                  <label className="admin-field is-full">
                    <span>Tour description</span>
                    <textarea
                      rows={3}
                      required
                      value={draft.description}
                      placeholder="Describe the journey atmosphere, landscapes, and highlights..."
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, description: e.target.value }))
                      }
                    />
                  </label>

                  <label className="admin-field">
                    <span>Included in package (one per line)</span>
                    <textarea
                      rows={4}
                      value={inclusionsText}
                      placeholder="Transport from Dhaka&#10;Accommodation&#10;Breakfast and dinner"
                      onChange={(e) => setInclusionsText(e.target.value)}
                    />
                  </label>

                  <label className="admin-field">
                    <span>Not included / exclusions (one per line)</span>
                    <textarea
                      rows={4}
                      value={exclusionsText}
                      placeholder="Personal shopping&#10;Travel insurance"
                      onChange={(e) => setExclusionsText(e.target.value)}
                    />
                  </label>
                </div>
              </div>

              {/* Step 2: Direct Multi-Photo Uploader */}
              <div className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <div className="tour-studio-step">
                    <span>02</span>
                    <h3>Tour photos &amp; gallery (direct file upload)</h3>
                  </div>
                  <span className="admin-badge is-teal">
                    {draft.galleryImages.length} photo
                    {draft.galleryImages.length === 1 ? '' : 's'} attached
                  </span>
                </div>

                <label className="admin-upload-zone">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                  />
                  <strong>
                    {uploading
                      ? 'Processing uploaded photos...'
                      : '+ Click or drop multiple tour photos here'}
                  </strong>
                  <small>
                    Supports JPG, PNG, WebP, GIF, or AVIF — choose multiple files at
                    once, then pick your cover photo below.
                  </small>
                </label>

                {draft.galleryImages.length > 0 && (
                  <div className="tour-gallery-grid">
                    {draft.galleryImages.map((src, idx) => {
                      const isCover = src === draft.coverImage;
                      return (
                        <div
                          key={`${idx}-${src.slice(0, 28)}`}
                          className={`tour-photo-tile${isCover ? ' is-cover' : ''}`}
                        >
                          <img src={src} alt={`Tour photo ${idx + 1}`} />
                          {isCover && (
                            <span className="tour-photo-cover-tag">Cover</span>
                          )}
                          <div className="tour-photo-actions">
                            <button
                              type="button"
                              onClick={() => setCoverPhoto(src)}
                            >
                              {isCover ? '✓ Cover' : 'Set cover'}
                            </button>
                            <button
                              type="button"
                              className="is-remove"
                              onClick={() => removePhoto(idx)}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Full Day-by-Day Itinerary Builder */}
              <div className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <div className="tour-studio-step">
                    <span>03</span>
                    <h3>Day-by-day itinerary &amp; staff run-sheet</h3>
                  </div>
                  <button
                    type="button"
                    className="soft-button"
                    onClick={addItineraryDay}
                  >
                    + Add day
                  </button>
                </div>

                <div className="itinerary-builder-list">
                  {draft.itinerary.map((day, dayIdx) => (
                    <div className="itinerary-day-editor" key={`${day.day}-${dayIdx}`}>
                      <div className="itinerary-day-editor-head">
                        <span className="itinerary-day-badge">{day.day}</span>
                        {draft.itinerary.length > 1 && (
                          <button
                            type="button"
                            className="admin-row-btn is-danger"
                            onClick={() => removeItineraryDay(dayIdx)}
                          >
                            Delete {day.day}
                          </button>
                        )}
                      </div>

                      <div className="admin-form-grid">
                        <label className="admin-field">
                          <span>Day headline</span>
                          <input
                            required
                            value={day.title}
                            placeholder="e.g. Arrive softly"
                            onChange={(e) =>
                              updateItineraryDay(dayIdx, { title: e.target.value })
                            }
                          />
                        </label>
                        <label className="admin-field">
                          <span>Day pace / theme</span>
                          <input
                            value={day.pace}
                            placeholder="e.g. Departure & hill climb"
                            onChange={(e) =>
                              updateItineraryDay(dayIdx, { pace: e.target.value })
                            }
                          />
                        </label>
                        <label className="admin-field is-full">
                          <span>Guest-facing summary</span>
                          <input
                            required
                            value={day.body}
                            placeholder="Short description shown on tour page and staff brief"
                            onChange={(e) =>
                              updateItineraryDay(dayIdx, { body: e.target.value })
                            }
                          />
                        </label>
                        <label className="admin-field is-full">
                          <span>Staff coordination note (shown in Staff Panel)</span>
                          <input
                            value={day.staffNote}
                            placeholder="e.g. Confirm army escort slot 45 mins prior"
                            onChange={(e) =>
                              updateItineraryDay(dayIdx, {
                                staffNote: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>

                      {/* Timed Run-Sheet Slots */}
                      <div className="itinerary-slots-box">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <strong style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                            TIMED SCHEDULE SLOTS
                          </strong>
                          <button
                            type="button"
                            className="admin-row-btn"
                            onClick={() => addSlot(dayIdx)}
                          >
                            + Add time slot
                          </button>
                        </div>
                        {day.slots.map((slot, slotIdx) => (
                          <div className="itinerary-slot-editor" key={slotIdx}>
                            <input
                              value={slot.time}
                              placeholder="07:00"
                              aria-label="Slot time"
                              onChange={(e) =>
                                updateSlot(dayIdx, slotIdx, 'time', e.target.value)
                              }
                            />
                            <input
                              value={slot.window}
                              placeholder="Morning / Night"
                              list="itinerary-time-windows"
                              aria-label="Time window (day or night)"
                              onChange={(e) =>
                                updateSlot(
                                  dayIdx,
                                  slotIdx,
                                  'window',
                                  e.target.value,
                                )
                              }
                            />
                            <input
                              value={slot.activity}
                              placeholder="What happens at this time..."
                              aria-label="Slot activity"
                              onChange={(e) =>
                                updateSlot(
                                  dayIdx,
                                  slotIdx,
                                  'activity',
                                  e.target.value,
                                )
                              }
                            />
                            <button
                              type="button"
                              className="admin-row-btn is-danger"
                              onClick={() => removeSlot(dayIdx, slotIdx)}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <datalist id="itinerary-time-windows">
                  <option value="Dawn" />
                  <option value="Morning" />
                  <option value="Midday" />
                  <option value="Afternoon" />
                  <option value="Evening" />
                  <option value="Night" />
                  <option value="Overnight" />
                </datalist>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" className="primary-button">
                  {editingId ? 'Save package changes' : 'Publish tour package'}
                </button>
                <button
                  type="button"
                  className="soft-button"
                  onClick={closePackageForm}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Published Packages Table */}
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Active catalog')}</div>
            <h2>{t('Tour packages & departures')}</h2>
          </div>
        </div>

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Package')}</th>
              <th>{t('Destination')}</th>
              <th>{t('Departure')}</th>
              <th>{t('Price / Seats')}</th>
              <th>{t('Itinerary')}</th>
              <th>{t('Status')}</th>
              <th>{t('Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {tours.map((pkg) => (
              <tr key={pkg.id}>
                <td>
                  <div className="tour-row-thumb">
                    <img src={pkg.coverImage} alt="" />
                    <div>
                      <b>{t(pkg.title)}</b>
                      <small>
                        {localizeDigits(pkg.durationDays)} {t('days')} ·{' '}
                        {localizeDigits(pkg.galleryImages.length)} {t('Gallery photos')}
                      </small>
                    </div>
                  </div>
                </td>
                <td>{t(pkg.destination)}</td>
                <td>
                  <b>{localizeDigits(pkg.departureDate)}</b>
                  <small>{t(pkg.meetingPoint)}</small>
                </td>
                <td>
                  <b>৳ {formatNumber(pkg.adultPrice)}</b>
                  <small>
                    {localizeDigits(pkg.seatsLeft)}/
                    {localizeDigits(pkg.capacity)} {t('seats open')}
                  </small>
                </td>
                <td>
                  <span className="admin-badge is-sky">
                    {localizeDigits(pkg.itinerary.length)} {t('days')}
                  </span>
                </td>
                <td>
                  <span
                    className={`admin-badge ${
                      pkg.status === 'Published'
                        ? 'is-published'
                        : pkg.status === 'Draft'
                          ? 'is-amber'
                          : ''
                    }`}
                  >
                    {t(pkg.status)}
                  </span>
                </td>
                <td>
                  {deletingId === pkg.id ? (
                    <div className="tour-row-actions">
                      <button
                        type="button"
                        className="red-button"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => confirmDeleteTour(pkg.id)}
                      >
                        {t('Confirm delete')}
                      </button>
                      <button
                        type="button"
                        className="soft-button"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => setDeletingId(null)}
                      >
                        {t('Cancel')}
                      </button>
                    </div>
                  ) : (
                    <div className="tour-row-actions">
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => openEditPackage(pkg)}
                      >
                        {t('Edit')}
                      </button>
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() => archiveToHistory(pkg)}
                      >
                        {t('Archive')}
                      </button>
                      <button
                        type="button"
                        className="admin-row-btn is-danger"
                        onClick={() => setDeletingId(pkg.id)}
                      >
                        {t('Delete')}
                      </button>
                      <Link className="admin-row-btn" href={`/tours/${pkg.slug}`}>
                        {t('View ↗')}
                      </Link>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

    </AdminShell>
  );
}
