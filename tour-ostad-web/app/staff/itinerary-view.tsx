'use client';

import './itinerary-view.css';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_ADMIN_TOURS,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminTourPackage,
} from '@/lib/admin-store';

type ScheduleSlot = {
  time: string;
  window: string;
  activity: string;
};

type FieldDayBrief = {
  pace: string;
  slots: ScheduleSlot[];
  staffNote: string;
};

const FIELD_BRIEFS: Record<string, FieldDayBrief[]> = {
  'pkg-sajek': [
    {
      pace: 'Departure & hill climb',
      slots: [
        {
          time: '06:30',
          window: 'Morning',
          activity:
            'Complete manifest check-in at Dhanmondi, confirm luggage tags, and depart on schedule.',
        },
        {
          time: '13:00',
          window: 'Midday',
          activity:
            'Highway lunch stop at Comilla; run headcount check before switching to Chander Gari hill convoy.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Arrive at Ruilui Para, distribute cottage keys, host sunset walk, and confirm dinner time.',
        },
      ],
      staffNote:
        'Confirm army escort slot timing at Baghaihat checkpoint 45 minutes prior to convoy arrival.',
    },
    {
      pace: 'Trail & viewpoints',
      slots: [
        {
          time: '06:00',
          window: 'Sunrise',
          activity:
            'Optional sunrise cloud-watch from veranda followed by hot local breakfast.',
        },
        {
          time: '10:30',
          window: 'Midday',
          activity:
            'Guided Konglak ridge walk and village craft stop; carry group first-aid kit and extra water.',
        },
        {
          time: '17:15',
          window: 'Sunset',
          activity:
            'Helipad golden-hour gathering, group photo, and evening BBQ / local dinner briefing.',
        },
      ],
      staffNote:
        'Double-check motion-sickness remedies and light jackets for guests before the evening breeze drops temperatures.',
    },
    {
      pace: 'Checkout & return',
      slots: [
        {
          time: '07:30',
          window: 'Morning',
          activity:
            'Final valley tea, cottage room inspection for left-behind items, and luggage load.',
        },
        {
          time: '11:00',
          window: 'Midday',
          activity:
            'Convoy descent toward Khagrachari with a scenic river-bridge rest & lunch break.',
        },
        {
          time: '20:30',
          window: 'Evening',
          activity:
            'Arrive back at Dhaka drop-off point; log final checkpoint and trip completion note.',
        },
      ],
      staffNote:
        'Verify every guest has collected their bags and send the safe-arrival update to the office dashboard.',
    },
  ],
  'pkg-saint-martin': [
    {
      pace: 'Ferry crossing',
      slots: [
        {
          time: '07:00',
          window: 'Morning',
          activity:
            'Gather group at pier, distribute verified ferry boarding passes, and verify life-vest access.',
        },
        {
          time: '13:30',
          window: 'Afternoon',
          activity:
            'Island transfer to western beach resort, room check-in, and coastal safety orientation.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Guided sunset beach walk and dinner spot recommendations along the shore.',
        },
      ],
      staffNote:
        'Monitor Coast Guard sailing clearance the night before departure and keep printed guest NID copies ready.',
    },
    {
      pace: 'Ocean & coral day',
      slots: [
        {
          time: '08:30',
          window: 'Morning',
          activity:
            'Charter boat trip toward Chera Dwip with coral spotting and reef-safety briefing.',
        },
        {
          time: '14:00',
          window: 'Afternoon',
          activity:
            'Free swim / rest hours; confirm afternoon tide timings before guests enter the water.',
        },
        {
          time: '19:00',
          window: 'Evening',
          activity:
            'Beachside seafood BBQ dinner and next-day return ferry schedule reminder.',
        },
      ],
      staffNote:
        'Check dietary allergies (shellfish/prawn) with the kitchen team at least 3 hours before dinner.',
    },
    {
      pace: 'Return voyage',
      slots: [
        {
          time: '08:00',
          window: 'Morning',
          activity:
            'Relaxed breakfast, room checkout, and final souvenir time near the jetty.',
        },
        {
          time: '14:30',
          window: 'Afternoon',
          activity:
            'Board return ferry with full headcount confirmation before gangway closes.',
        },
        {
          time: '18:30',
          window: 'Evening',
          activity:
            'Mainland arrival and onward coach connection; close trip manifest.',
        },
      ],
      staffNote:
        'Arrive at the island pier 40 minutes early to secure group seating together on the return ferry.',
    },
  ],
  'pkg-sylhet': [
    {
      pace: 'Tea trails & hills',
      slots: [
        {
          time: '07:00',
          window: 'Morning',
          activity:
            'Board AC transport at Kamalapur, verify attendance, and share morning snacks.',
        },
        {
          time: '13:00',
          window: 'Midday',
          activity:
            'Arrive in Sylhet, local lunch stop, and guided walk across Malini Chora tea terraces.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Guesthouse check-in, seven-layer tea tasting, and relaxed evening briefing.',
        },
      ],
      staffNote:
        'Keep spare ponchos and umbrellas in the vehicle trunk in case of sudden Sylhet showers.',
    },
    {
      pace: 'River morning & return',
      slots: [
        {
          time: '07:30',
          window: 'Morning',
          activity:
            'Breakfast and morning boat ride along clear river bends with life jackets provided.',
        },
        {
          time: '12:30',
          window: 'Midday',
          activity:
            'Scenic lookout pause and quick spice-market stop before starting return drive.',
        },
        {
          time: '19:30',
          window: 'Evening',
          activity:
            'Drop-off in Dhaka and submit final checkpoint update.',
        },
      ],
      staffNote:
        'Remind guests to wear quick-dry footwear for riverside boarding steps.',
    },
  ],
};

function formatDateBadge(
  startDate: string,
  offsetDays: number,
  locale: 'en' | 'bn',
) {
  const date = new Date(Date.parse(startDate) + offsetDays * 86400000);
  const iso = date.toISOString().slice(0, 10);
  const pretty = date.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return `${pretty} · ${iso}`;
}

function classifyInclusion(item: string) {
  if (/transport|transfer|ferry/i.test(item)) return 'Transport';
  if (/accommodation|guesthouse/i.test(item)) return 'Stay';
  if (/breakfast|dinner|lunch/i.test(item)) return 'Meals';
  return 'Service';
}

export function StaffItineraryView() {
  const { t, language, localizeDigits } = useLanguage();
  const [adminTours, setAdminTours] =
    useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [selectedTitle, setSelectedTitle] = useState(
    DEFAULT_ADMIN_TOURS[0].title,
  );
  const [selectedDay, setSelectedDay] = useState<string>('ALL');

  useEffect(() => {
    const sync = () => {
      const loaded = readStore<AdminTourPackage[]>(
        STORE_KEYS.tours,
        DEFAULT_ADMIN_TOURS,
      );
      if (loaded.length > 0) {
        setAdminTours(loaded);
        setSelectedTitle((curr) =>
          loaded.some((item) => item.title === curr) ? curr : loaded[0].title,
        );
      }
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const tour =
    adminTours.find((item) => item.title === selectedTitle) ?? adminTours[0];
  const departure = {
    date: tour.departureDate,
    endDate: tour.endDate,
    meetingPoint: tour.meetingPoint,
    capacity: tour.capacity,
    seatsLeft: tour.seatsLeft,
  };
  const briefs = tour.itinerary.map((day, idx) => ({
    pace: day.pace || FIELD_BRIEFS[tour.id]?.[idx]?.pace || 'Guided day',
    slots: day.slots?.length ? day.slots : FIELD_BRIEFS[tour.id]?.[idx]?.slots ?? [],
    staffNote:
      day.staffNote ||
      FIELD_BRIEFS[tour.id]?.[idx]?.staffNote ||
      'Verify guest headcount and timing.',
  }));

  const transportItems = tour.inclusions.filter(
    (item) => classifyInclusion(item) === 'Transport',
  );
  const stayItems = tour.inclusions.filter(
    (item) => classifyInclusion(item) === 'Stay',
  );
  const mealItems = tour.inclusions.filter(
    (item) => classifyInclusion(item) === 'Meals',
  );

  const visibleDays =
    selectedDay === 'ALL'
      ? tour.itinerary.map((day, idx) => ({ day, idx }))
      : tour.itinerary
          .map((day, idx) => ({ day, idx }))
          .filter(({ day }) => day.day === selectedDay);

  return (
    <section className="page-shell staff-page staff-itinerary-page">
      <Link className="staff-back-link" href="/staff">
        <span className="staff-back-arrow" aria-hidden="true">
          ←
        </span>
        <span>{t('Back to dashboard')}</span>
      </Link>

      {/* Emerald Field Itinerary Hero */}
      <div className="staff-top itinerary-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" /> {t(tour.destination)} ·{' '}
            {localizeDigits(departure.date)} –{' '}
            {localizeDigits(departure.endDate)}
          </span>
          <h1>{t('Tour itinerary')}</h1>
          <p>
            {t('Field run-sheet for')} {t(tour.title)} · {t('Meet-up at')}{' '}
            {t(departure.meetingPoint)}
          </p>
        </div>

        <div className="itinerary-tour-selector">
          <StyledDropdown
            label="Selected tour"
            value={selectedTitle}
            options={adminTours.map((item) => item.title)}
            onChange={(next) => {
              setSelectedTitle(next);
              setSelectedDay('ALL');
            }}
          />
        </div>
      </div>

      {/* Operations Quick-Reference Strip */}
      <div className="field-summary itinerary-kpis">
        <div className="kpi-card kpi-teal">
          <div className="kpi-head">
            <span className="kpi-label">{t('Duration')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ◷
            </span>
          </div>
          <b>
            {localizeDigits(tour.durationDays)} {t('days')}
          </b>
          <small>
            {localizeDigits(departure.date)} {t('to')}{' '}
            {localizeDigits(departure.endDate)}
          </small>
        </div>

        <div className="kpi-card kpi-sky">
          <div className="kpi-head">
            <span className="kpi-label">{t('Meeting point')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ↗
            </span>
          </div>
          <b className="kpi-text-val">{t(departure.meetingPoint)}</b>
          <small>{t('Day 01 group check-in')}</small>
        </div>

        <div className="kpi-card kpi-mint">
          <div className="kpi-head">
            <span className="kpi-label">{t('Group capacity')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ♧
            </span>
          </div>
          <b>
            {localizeDigits(departure.capacity)} {t('max')}
          </b>
          <small>
            {localizeDigits(departure.seatsLeft)} {t('seats currently open')}
          </small>
        </div>

        <div className="kpi-card kpi-amber">
          <div className="kpi-head">
            <span className="kpi-label">{t('Trail pace')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ✦
            </span>
          </div>
          <b className="kpi-cap">{t(tour.difficulty)}</b>
          <small>{t(tour.tag)}</small>
        </div>
      </div>

      {/* Day Filter Bar + Timeline */}
      <div className="itinerary-board">
        <div className="itinerary-board-head">
          <div>
            <div className="staff-eyebrow">{t('Day-by-day run sheet')}</div>
            <h2>{t(tour.title)}</h2>
          </div>

          <div
            className="itinerary-day-tabs"
            role="group"
            aria-label={t('Day-by-day run sheet')}
          >
            <button
              type="button"
              className={`itinerary-day-tab${selectedDay === 'ALL' ? ' is-active' : ''}`}
              onClick={() => setSelectedDay('ALL')}
            >
              {t('All days')} ({localizeDigits(tour.itinerary.length)})
            </button>
            {tour.itinerary.map((day) => (
              <button
                key={day.day}
                type="button"
                className={`itinerary-day-tab${selectedDay === day.day ? ' is-active' : ''}`}
                onClick={() => setSelectedDay(day.day)}
              >
                {t(day.day)}
              </button>
            ))}
          </div>
        </div>

        <div className="staff-timeline">
          {visibleDays.map(({ day, idx }) => {
            const brief = briefs[idx];
            const showStay =
              idx < tour.durationDays - 1 && stayItems.length > 0;
            const showTransport = idx === 0 && transportItems.length > 0;

            return (
              <article className="staff-timeline-item" key={day.day}>
                <div className="staff-timeline-rail" aria-hidden="true">
                  <span className="staff-timeline-node">
                    {localizeDigits(String(idx + 1).padStart(2, '0'))}
                  </span>
                </div>

                <div className="staff-day-card">
                  <div className="staff-day-head">
                    <div>
                      <div className="staff-day-badges">
                        <span className="staff-day-pill">{t(day.day)}</span>
                        <span className="staff-date-label">
                          {localizeDigits(
                            formatDateBadge(departure.date, idx, language),
                          )}
                        </span>
                        {brief && (
                          <span className="staff-pace-pill">
                            {t(brief.pace)}
                          </span>
                        )}
                      </div>
                      <h3>{t(day.title)}</h3>
                    </div>
                  </div>

                  <p className="staff-day-summary">{t(day.body)}</p>

                  {brief && (
                    <div className="staff-schedule-list">
                      {brief.slots.map((slot) => (
                        <div className="staff-schedule-row" key={slot.time}>
                          <div className="schedule-time-col">
                            <strong>{localizeDigits(slot.time)}</strong>
                            <span>{t(slot.window)}</span>
                          </div>
                          <p>{t(slot.activity)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="staff-day-logistics">
                    {showTransport && (
                      <div className="logistics-chip is-sky">
                        <span>↗ {t('Transport')}</span>
                        <strong>
                          {transportItems.map((item) => t(item)).join(', ')}
                        </strong>
                      </div>
                    )}
                    {showStay && (
                      <div className="logistics-chip is-mint">
                        <span>✦ {t('Overnight stay')}</span>
                        <strong>
                          {stayItems.map((item) => t(item)).join(', ')}
                        </strong>
                      </div>
                    )}
                    {mealItems.length > 0 && (
                      <div className="logistics-chip is-amber">
                        <span>♧ {t('Meals covered')}</span>
                        <strong>
                          {mealItems.map((item) => t(item)).join(', ')}
                        </strong>
                      </div>
                    )}
                  </div>

                  {brief && (
                    <div className="staff-guide-note">
                      <span className="guide-note-icon" aria-hidden="true">
                        ✦
                      </span>
                      <div>
                        <strong>{t('Staff coordination note')}</strong>
                        <p>{t(brief.staffNote)}</p>
                      </div>
                    </div>
                  )}

                  <div className="staff-day-footer">
                    <Link
                      className="soft-button staff-day-link"
                      href="/staff/checkpoints"
                    >
                      {t('Update checkpoints →')}
                    </Link>
                    <Link
                      className="outline-button staff-day-link"
                      href="/staff/incidents"
                    >
                      {t('Log field note / incident')}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Operational Inclusions & Exclusions Reference */}
      <div className="itinerary-ops-grid">
        <section className="ops-ref-card is-included">
          <div className="staff-eyebrow">{t('Package coverage')}</div>
          <h3>{t('Included in guest booking')}</h3>
          <ul>
            {tour.inclusions.map((item) => (
              <li key={item}>
                <span aria-hidden="true">✓</span>
                <span>{t(item)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="ops-ref-card is-excluded">
          <div className="staff-eyebrow is-amber">{t('Guest-paid extras')}</div>
          <h3>{t('Not included (inform guests)')}</h3>
          <ul>
            {tour.exclusions.map((item) => (
              <li key={item}>
                <span aria-hidden="true">×</span>
                <span>{t(item)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
