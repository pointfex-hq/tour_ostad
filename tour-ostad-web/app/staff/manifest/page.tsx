'use client';

import { FieldWork } from '@/components/live-field-work';
import './manifest.css';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { travellerManifest, type TravellerRecord } from './roster';
import { useLanguage } from '@/components/language-provider';
import { pushAdminNotification } from '@/lib/admin-store';
import { USE_MOCK_API } from '@/lib/runtime-mode';

const STORAGE_KEY = 'staff-manifest-checked-dep-sajek-18';

type FilterTab = 'all' | 'checked' | 'awaiting';

export default function StaffManifestPage() {
  return !USE_MOCK_API ? (
    <FieldWork mode="manifest" />
  ) : (
    <DemoPage />
  );
}

function DemoPage() {
  const { t, language, localizeDigits } = useLanguage();
  const [checkedIds, setCheckedIds] = useState<string[]>(['trv-1']);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) setCheckedIds(parsed);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  function toggleChecked(id: string) {
    const person = travellerManifest.find((item) => item.id === id);
    const wasChecked = checkedIds.includes(id);
    setCheckedIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    if (person) {
      const staffName = localStorage.getItem('staff-name') || 'Staff guide';
      pushAdminNotification({
        category: 'Staff Activity',
        severity: wasChecked ? 'warning' : 'success',
        icon: '♧',
        title: `${staffName} ${wasChecked ? 'unchecked' : 'checked in'} ${person.name}`,
        body: `Traveller #${person.bookingRef} (${person.tourTitle}) status updated to ${wasChecked ? 'Awaiting arrival' : 'Checked in'}.`,
        actor: `Staff · ${staffName}`,
        actionLabel: 'Open participants →',
        actionHref: '/admin/participants',
      });
    }
  }

  const totalCount = travellerManifest.length;
  const checkedCount = travellerManifest.filter((item) =>
    checkedIds.includes(item.id),
  ).length;
  const awaitingCount = totalCount - checkedCount;
  const checkInPct = totalCount
    ? Math.round((checkedCount / totalCount) * 100)
    : 0;
  const adultCount = travellerManifest.filter(
    (item) => item.passengerType === 'Adult',
  ).length;
  const childCount = travellerManifest.filter(
    (item) => item.passengerType === 'Child',
  ).length;

  const visibleTravellers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return travellerManifest.filter((item) => {
      const isChecked = checkedIds.includes(item.id);
      if (filter === 'checked' && !isChecked) return false;
      if (filter === 'awaiting' && isChecked) return false;
      if (!needle) return true;
      return [
        item.name,
        item.bookingRef,
        item.mobile,
        item.email,
        item.tourTitle,
        item.roomAssignment,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [query, filter, checkedIds]);

  const activeIndex = useMemo(
    () =>
      activeId ? travellerManifest.findIndex((item) => item.id === activeId) : -1,
    [activeId],
  );
  const activeTraveller: TravellerRecord | null =
    activeIndex >= 0 ? travellerManifest[activeIndex] : null;

  useEffect(() => {
    if (!activeTraveller) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActiveId(null);
      } else if (event.key === 'ArrowRight') {
        const nextIdx = (activeIndex + 1) % travellerManifest.length;
        setActiveId(travellerManifest[nextIdx].id);
      } else if (event.key === 'ArrowLeft') {
        const prevIdx =
          (activeIndex - 1 + travellerManifest.length) %
          travellerManifest.length;
        setActiveId(travellerManifest[prevIdx].id);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeTraveller, activeIndex]);

  const first = travellerManifest[0];
  return (
    <section className="page-shell staff-page manifest-page">
      <Link className="staff-back-link" href="/staff">
        <span className="staff-back-arrow" aria-hidden="true">
          ←
        </span>
        <span>{t('Back to dashboard')}</span>
      </Link>

      {/* Emerald Departure Hero Banner */}
      <div className="staff-top manifest-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" /> {t(first.tourTitle)} ·{' '}
            {localizeDigits(first.departureDate)}
          </span>
          <h1>{t('Travellers & Check-in')}</h1>
          <p>
            {t('Meet-up at')} {t(first.meetingPoint)} ·{' '}
            {t(
              'Click any traveller to view full registration, tour assignment, and care notes.',
            )}
          </p>
        </div>
        <div className="checklist-hero-stat">
          <strong>
            {localizeDigits(checkedCount)}/{localizeDigits(totalCount)}
          </strong>
          <span>
            {localizeDigits(checkInPct)}% {t('checked in')}
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="field-summary manifest-kpis">
        <div className="kpi-card kpi-teal">
          <div className="kpi-head">
            <span className="kpi-label">{t('Total travellers')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ♧
            </span>
          </div>
          <b>{localizeDigits(totalCount)}</b>
          <small>{t(first.tourTitle)}</small>
        </div>
        <div className="kpi-card kpi-mint">
          <div className="kpi-head">
            <span className="kpi-label">{t('Checked in')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ✓
            </span>
          </div>
          <b>{localizeDigits(checkedCount)}</b>
          <small>
            {localizeDigits(checkInPct)}% {t('arrived at meet-up')}
          </small>
        </div>
        <div className="kpi-card kpi-amber">
          <div className="kpi-head">
            <span className="kpi-label">{t('Awaiting arrival')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ◷
            </span>
          </div>
          <b>{localizeDigits(awaitingCount)}</b>
          <small>
            {awaitingCount === 0
              ? t('Everyone accounted for')
              : t('Pending check-in')}
          </small>
        </div>
        <div className="kpi-card kpi-sky">
          <div className="kpi-head">
            <span className="kpi-label">{t('Group mix')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ✦
            </span>
          </div>
          <b>
            {language === 'bn'
              ? `${localizeDigits(adultCount)} প্র · ${localizeDigits(childCount)} শি`
              : `${adultCount}A · ${childCount}C`}
          </b>
          <small>
            {localizeDigits(adultCount)} {t('Adults')},{' '}
            {localizeDigits(childCount)} {t('Child')}
          </small>
        </div>
      </div>

      {/* Main Manifest Card */}
      <div className="manifest-card">
        <div className="manifest-card-head">
          <div>
            <div className="staff-eyebrow">{t('Assigned manifest')}</div>
            <h2>{t('Departure roster')}</h2>
          </div>
          <span
            className={`checklist-pill${awaitingCount === 0 ? ' is-complete' : ''}`}
          >
            {awaitingCount === 0
              ? t('All checked in ✓')
              : `${localizeDigits(checkedCount)}/${localizeDigits(totalCount)} ${t('checked in')}`}
          </span>
        </div>

        <div className="checklist-progress-wrap" aria-hidden="true">
          <div className="checklist-progress-track">
            <span style={{ width: `${checkInPct}%` }} />
          </div>
          <small>{localizeDigits(checkInPct)}%</small>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="manifest-toolbar">
          <div className="manifest-search-wrap">
            <span className="manifest-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              type="text"
              aria-label={t('Search travellers')}
              placeholder={t(
                'Search by name, booking ref, phone, or cottage...',
              )}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="manifest-search-clear"
                aria-label={t('Clear search')}
                onClick={() => setQuery('')}
              >
                ×
              </button>
            )}
          </div>

          <div
            className="manifest-filter-pills"
            role="group"
            aria-label={t('Search travellers')}
          >
            <button
              type="button"
              className={`manifest-filter-btn${filter === 'all' ? ' is-active' : ''}`}
              onClick={() => setFilter('all')}
            >
              {t('All')} ({localizeDigits(totalCount)})
            </button>
            <button
              type="button"
              className={`manifest-filter-btn${filter === 'checked' ? ' is-active' : ''}`}
              onClick={() => setFilter('checked')}
            >
              {t('Checked in')} ({localizeDigits(checkedCount)})
            </button>
            <button
              type="button"
              className={`manifest-filter-btn${filter === 'awaiting' ? ' is-active' : ''}`}
              onClick={() => setFilter('awaiting')}
            >
              {t('Awaiting')} ({localizeDigits(awaitingCount)})
            </button>
          </div>
        </div>

        {/* Traveller Cards List */}
        <div className="traveller-list">
          {visibleTravellers.length === 0 && (
            <div className="manifest-empty">
              <p>{t('No travellers match your current search or filter.')}</p>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                {t('Reset view')}
              </button>
            </div>
          )}

          {visibleTravellers.map((traveller) => {
            const isChecked = checkedIds.includes(traveller.id);
            const hasCareAlert =
              traveller.medicalNotes !== 'None reported' ||
              traveller.dietaryNotes !== 'No restrictions';

            return (
              <article
                className={`traveller-card staff-guest-row${isChecked ? ' is-checked' : ''}`}
                key={traveller.id}
              >
                <button
                  type="button"
                  className="traveller-card-trigger"
                  onClick={() => setActiveId(traveller.id)}
                  aria-label={`${t('View details')} — ${traveller.name}`}
                >
                  <span
                    className={`traveller-avatar tone-${traveller.avatarTone}`}
                    aria-hidden="true"
                  >
                    {traveller.initials}
                  </span>

                  <span className="traveller-main">
                    <span className="traveller-name-row">
                      <strong>{traveller.name}</strong>
                      <span className="traveller-ref-pill">
                        #{traveller.bookingRef}
                      </span>
                      <span className="traveller-type-pill">
                        {t(traveller.passengerType)}
                      </span>
                      {hasCareAlert && (
                        <span className="traveller-care-pill">
                          ✦ {t('Care note')}
                        </span>
                      )}
                    </span>

                    <span className="traveller-meta-chips">
                      <span>✦ {t(traveller.tourTitle)}</span>
                      <span>☎ {localizeDigits(traveller.mobile)}</span>
                      <span>⌂ {traveller.roomAssignment}</span>
                    </span>
                  </span>
                </button>

                <div className="traveller-actions">
                  <button
                    type="button"
                    className="traveller-details-btn"
                    onClick={() => setActiveId(traveller.id)}
                  >
                    {t('View details')}
                  </button>
                  <button
                    type="button"
                    className={
                      isChecked
                        ? 'soft-button traveller-checkin-btn'
                        : 'primary-button traveller-checkin-btn'
                    }
                    onClick={() => toggleChecked(traveller.id)}
                  >
                    {isChecked ? t('Checked in ✓') : t('Mark arrived')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Traveller Details Popup Modal */}
      {activeTraveller && (
        <div
          className="traveller-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setActiveId(null);
          }}
        >
          <div
            className="traveller-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="traveller-modal-title"
          >
            {/* Modal Header */}
            <div className="traveller-modal-header">
              <div className="traveller-modal-identity">
                <span
                  className={`traveller-avatar is-lg tone-${activeTraveller.avatarTone}`}
                  aria-hidden="true"
                >
                  {activeTraveller.initials}
                </span>
                <div>
                  <div className="traveller-modal-badges">
                    <span className="modal-ref-badge">
                      #{activeTraveller.bookingRef}
                    </span>
                    <span className="modal-type-badge">
                      {t(activeTraveller.passengerType)}
                    </span>
                    <span
                      className={`modal-checkin-badge${checkedIds.includes(activeTraveller.id) ? ' is-checked' : ''}`}
                    >
                      {checkedIds.includes(activeTraveller.id)
                        ? `✓ ${t('Checked in')}`
                        : `◷ ${t('Awaiting arrival')}`}
                    </span>
                  </div>
                  <h3 id="traveller-modal-title">{activeTraveller.name}</h3>
                  <p>
                    {t('Registered')}{' '}
                    {localizeDigits(
                      language === 'bn'
                        ? activeTraveller.registeredAt.replace('Dec', 'ডিসে')
                        : activeTraveller.registeredAt,
                    )}{' '}
                    · {t(activeTraveller.bookingStatus)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="traveller-modal-close"
                aria-label={t('Close traveller details')}
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div className="traveller-modal-body">
              {/* Section 1: Tour & Booking Assignment */}
              <div className="modal-section modal-tour-box">
                <div className="modal-section-title">
                  {t('Assigned tour & booking')}
                </div>
                <div className="modal-info-grid">
                  <div>
                    <span>{t('Tour package')}</span>
                    <strong>{t(activeTraveller.tourTitle)}</strong>
                  </div>
                  <div>
                    <span>{t('Travel dates')}</span>
                    <strong>
                      {localizeDigits(activeTraveller.departureDate)} –{' '}
                      {localizeDigits(activeTraveller.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Meeting point')}</span>
                    <strong>{t(activeTraveller.meetingPoint)}</strong>
                  </div>
                  <div>
                    <span>{t('Group / Party')}</span>
                    <strong>{t(activeTraveller.groupSummary)}</strong>
                  </div>
                  <div>
                    <span>{t('Room assignment')}</span>
                    <strong>{activeTraveller.roomAssignment}</strong>
                  </div>
                  <div>
                    <span>{t('Payment status')}</span>
                    <strong className="is-verified">
                      ✓ {t(activeTraveller.paymentStatus)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Section 2: Registration & Contact Info */}
              <div className="modal-section">
                <div className="modal-section-title">
                  {t('Registration & contact details')}
                </div>
                <div className="modal-info-grid">
                  <div>
                    <span>{t('Full name')}</span>
                    <strong>{activeTraveller.name}</strong>
                  </div>
                  <div>
                    <span>{t('Mobile number')}</span>
                    <strong>
                      <a href={`tel:${activeTraveller.mobile.replace(/\s+/g, '')}`}>
                        {localizeDigits(activeTraveller.mobile)}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('Email address')}</span>
                    <strong>
                      <a href={`mailto:${activeTraveller.email}`}>
                        {activeTraveller.email}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('ID verification')}</span>
                    <strong>{localizeDigits(activeTraveller.nidMasked)}</strong>
                  </div>
                  <div>
                    <span>{t('Blood group')}</span>
                    <strong>{activeTraveller.bloodGroup}</strong>
                  </div>
                  <div>
                    <span>{t('Emergency contact')}</span>
                    <strong>
                      {activeTraveller.emergencyContact.name} (
                      {t(activeTraveller.emergencyContact.relation)}) ·{' '}
                      <a
                        href={`tel:${activeTraveller.emergencyContact.phone.replace(/\s+/g, '')}`}
                      >
                        {localizeDigits(activeTraveller.emergencyContact.phone)}
                      </a>
                    </strong>
                  </div>
                </div>
              </div>

              {/* Section 3: Dietary, Medical & Special Requests */}
              <div className="modal-section modal-care-box">
                <div className="modal-section-title">
                  {t('Dietary, medical & special requests')}
                </div>
                <div className="modal-care-grid">
                  <div>
                    <span>{t('Dietary preference')}</span>
                    <p>{t(activeTraveller.dietaryNotes)}</p>
                  </div>
                  <div>
                    <span>{t('Medical notes')}</span>
                    <p>{t(activeTraveller.medicalNotes)}</p>
                  </div>
                  <div className="modal-care-full">
                    <span>{t('Special request')}</span>
                    <p>{t(activeTraveller.specialRequest)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="traveller-modal-footer">
              <div className="traveller-modal-pager">
                <button
                  type="button"
                  className="outline-button modal-nav-btn"
                  onClick={() => {
                    const prevIdx =
                      (activeIndex - 1 + travellerManifest.length) %
                      travellerManifest.length;
                    setActiveId(travellerManifest[prevIdx].id);
                  }}
                >
                  {t('← Prev')}
                </button>
                <span className="modal-step-count">
                  {localizeDigits(activeIndex + 1)} {t('of')}{' '}
                  {localizeDigits(travellerManifest.length)}
                </span>
                <button
                  type="button"
                  className="outline-button modal-nav-btn"
                  onClick={() => {
                    const nextIdx =
                      (activeIndex + 1) % travellerManifest.length;
                    setActiveId(travellerManifest[nextIdx].id);
                  }}
                >
                  {t('Next →')}
                </button>
              </div>

              <button
                type="button"
                className={
                  checkedIds.includes(activeTraveller.id)
                    ? 'soft-button'
                    : 'primary-button'
                }
                onClick={() => toggleChecked(activeTraveller.id)}
              >
                {checkedIds.includes(activeTraveller.id)
                  ? t('Checked in ✓')
                  : t('Mark arrived')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
