'use client';

import { useEffect, useState } from 'react';
import type { Tour } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';
import './trip-guide.css';

const notes: Record<string, string> = {
  'pkg-sajek':
    'Follow the ridgelines of Sajek with a local guide. Leave time between walks for the mist to clear. Cooler, drier months suit trail walks. Pack shoes with a good grip and a light layer.',
  'pkg-saint-martin':
    'Cross by ferry and explore the western shore on foot. Look for coral from the boat and watch the sunset over the island. Check seasonal sailing permissions before departure and bring sun protection.',
  'pkg-sylhet':
    'Walk the tea gardens and follow the bends of the river on this short break from Dhaka. The gardens are especially green during the rains. Bring a rain shell and walking shoes.',
};

type DaySpotlight = {
  pace: string;
  moments: Array<{ time: string; detail: string }>;
  tip: string;
};

const daySpotlights: Record<string, DaySpotlight[]> = {
  'pkg-sajek': [
    {
      pace: 'Scenic arrival',
      moments: [
        { time: 'Morning', detail: 'Group meetup and scenic hill climb toward Ruilui Para.' },
        { time: 'Afternoon', detail: 'Check into wooden ridge cottages and stretch out with hill tea.' },
        { time: 'Evening', detail: 'Golden hour at Konglak viewpoints followed by a warm local dinner.' },
      ],
      tip: 'Keep a light jacket in your daypack—temperatures drop quickly after sunset on the ridge.',
    },
    {
      pace: 'Slow explorer',
      moments: [
        { time: 'Sunrise', detail: 'Watch low valley clouds drift below the hills right from the veranda.' },
        { time: 'Midday', detail: 'Guided village ridge walk with stops at local bamboo craft stalls.' },
        { time: 'Sunset', detail: 'Unhurried golden-hour viewpoint session and stargazing at night.' },
      ],
      tip: 'Wear closed-toe shoes with decent grip for morning dew along the hillside footpaths.',
    },
    {
      pace: 'Easy return',
      moments: [
        { time: 'Morning', detail: 'One last misty morning walk and fresh breakfast overlooking the valley.' },
        { time: 'Midday', detail: 'Leisurely descent with a scenic river-bridge photo stop.' },
        { time: 'Evening', detail: 'Comfortable transfer back to Dhaka with memories packed.' },
      ],
      tip: 'Charge your phone overnight—morning mist views are the best photo window of the trip.',
    },
  ],
  'pkg-saint-martin': [
    {
      pace: 'Island crossing',
      moments: [
        { time: 'Morning', detail: 'Board the island ferry and watch the water turn deep turquoise.' },
        { time: 'Afternoon', detail: 'Island transfer, seaside check-in, and barefoot walk along the western beach.' },
        { time: 'Evening', detail: 'Sunset breeze by the shore and relaxed first evening under the palms.' },
      ],
      tip: 'Keep sunscreen, sunglasses, and a light scarf handy on the upper ferry deck.',
    },
    {
      pace: 'Ocean & coral',
      moments: [
        { time: 'Morning', detail: 'Boat outing toward Chera Dwip with clear-water coral spotting.' },
        { time: 'Afternoon', detail: 'Swim, snorkel, or lounge in shaded coastal spots at your own pace.' },
        { time: 'Evening', detail: 'Fresh grilled seafood dinner by the water as the tide rolls in.' },
      ],
      tip: 'Carry a dry bag for your phone and reef-safe sunscreen to protect the island coral.',
    },
    {
      pace: 'Calm farewell',
      moments: [
        { time: 'Morning', detail: 'Quiet sunrise stroll along the tide line and relaxed island breakfast.' },
        { time: 'Midday', detail: 'Collect local shells/spices before boarding the afternoon return ferry.' },
        { time: 'Evening', detail: 'Smooth mainland arrival and onward connection home.' },
      ],
      tip: 'Keep your ferry ticket handy in an outer pocket for quick pier boarding.',
    },
  ],
  'pkg-sylhet': [
    {
      pace: 'Green escape',
      moments: [
        { time: 'Morning', detail: 'Relaxed AC drive north from Dhaka into rolling emerald hills.' },
        { time: 'Afternoon', detail: 'Guided walk through terraced tea gardens and local village trails.' },
        { time: 'Evening', detail: 'Check into the guesthouse and enjoy classic seven-layer tea.' },
      ],
      tip: 'Pack a compact rain shell or umbrella—Sylhet showers pass fast and leave the hills glowing.',
    },
    {
      pace: 'River & return',
      moments: [
        { time: 'Morning', detail: 'Early riverside boat glide and fresh local breakfast by the water.' },
        { time: 'Midday', detail: 'Final scenic lookout stop and spice-market browse.' },
        { time: 'Evening', detail: 'Comfortable return drive to Dhaka arriving refreshed.' },
      ],
      tip: 'Quick-dry sandals or walking shoes make riverside stops effortless.',
    },
  ],
};

function category(item: string) {
  if (/transport|transfer|ferry/i.test(item)) return 'Transport';
  if (/accommodation|guesthouse/i.test(item)) return 'Stay';
  if (/breakfast|dinner|lunch/i.test(item)) return 'Meals';
  return 'Activities & services';
}

function formatDayDate(
  startDate: string | undefined,
  offsetDays: number,
  language: 'en' | 'bn',
) {
  if (!startDate) return null;
  const timestamp = Date.parse(startDate);
  if (!Number.isFinite(timestamp)) return null;
  const date = new Date(timestamp + offsetDays * 86400000);
  const iso = date.toISOString().slice(0, 10);
  const pretty = date.toLocaleDateString(
    language === 'bn' ? 'bn-BD' : 'en-US',
    {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    },
  );
  return { iso, pretty };
}

function getFallbackSpotlight(dayTitle: string, destination: string): DaySpotlight {
  return {
    pace: 'Balanced pace',
    moments: [
      { time: 'Morning', detail: `Begin the day in ${destination} with your local host.` },
      { time: 'Afternoon', detail: `Explore highlights around "${dayTitle}" with unhurried breaks.` },
      { time: 'Evening', detail: 'Wind down with local food and stories with the group.' },
    ],
    tip: 'Carry a reusable water bottle, comfortable shoes, and a light layer for evening breezes.',
  };
}

export function TripGuide({ tour }: { tour: Tour }) {
  const { t, language, localizeDigits } = useLanguage();
  const trip = tour.departures[0];
  const categories = Array.from(new Set(tour.inclusions.map(category)));
  const [openDays, setOpenDays] = useState<Record<number, boolean>>({ 0: true });
  const [activePopupIndex, setActivePopupIndex] = useState<number | null>(null);

  const allExpanded =
    tour.itinerary.length > 0 &&
    tour.itinerary.every((_, idx) => Boolean(openDays[idx]));

  function toggleAllDays() {
    if (allExpanded) {
      setOpenDays({ 0: true });
    } else {
      const next: Record<number, boolean> = {};
      tour.itinerary.forEach((_, idx) => {
        next[idx] = true;
      });
      setOpenDays(next);
    }
  }

  useEffect(() => {
    if (activePopupIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActivePopupIndex(null);
      } else if (event.key === 'ArrowRight') {
        setActivePopupIndex((curr) =>
          curr === null ? null : (curr + 1) % tour.itinerary.length,
        );
      } else if (event.key === 'ArrowLeft') {
        setActivePopupIndex((curr) =>
          curr === null
            ? null
            : (curr - 1 + tour.itinerary.length) % tour.itinerary.length,
        );
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePopupIndex, tour.itinerary.length]);

  const stayItems = tour.inclusions.filter((item) => category(item) === 'Stay');
  const transportItems = tour.inclusions.filter(
    (item) => category(item) === 'Transport',
  );
  const mealItems = tour.inclusions.filter((item) => category(item) === 'Meals');

  const activeDay =
    activePopupIndex !== null ? tour.itinerary[activePopupIndex] : null;
  const activeDayDate =
    activePopupIndex !== null && trip
      ? formatDayDate(trip.date, activePopupIndex, language)
      : null;
  const activeSpotlight =
    activePopupIndex !== null && activeDay
      ? (daySpotlights[tour.id]?.[activePopupIndex] ??
        getFallbackSpotlight(activeDay.title, tour.destination))
      : null;

  return (
    <section className="trip-guide">
      <div className="guide-intro">
        <div className="eyebrow">{t('Trip overview')}</div>
        <h2>{t('About this tour')}</h2>
        <p>{t(notes[tour.id] || tour.description)}</p>
        {trip ? (
          <div className="trip-facts">
            <span>
              {t('Meet at')} <b>{t(trip.meetingPoint)}</b>
            </span>
            <span>
              {t('Group size')}{' '}
              <b>
                {t('Up to')} {localizeDigits(trip.capacity)}
              </b>
            </span>
            <span>
              {t('Travel dates')}{' '}
              <b>
                {localizeDigits(trip.date)} – {localizeDigits(trip.endDate)}
              </b>
            </span>
          </div>
        ) : (
          <p>{t('No upcoming departures')}</p>
        )}
      </div>

      <div className="itinerary-section">
        <div className="itinerary-header">
          <div>
            <div className="eyebrow">{t('Your route')}</div>
            <h2>{t('Day by day')}</h2>
          </div>
          <div className="itinerary-header-actions">
            <span className="itinerary-meta-pill">
              {localizeDigits(tour.durationDays)} {t('days')} ·{' '}
              {t(tour.destination)}
            </span>
            <button
              type="button"
              className="itinerary-toggle-all"
              onClick={toggleAllDays}
            >
              {allExpanded ? t('Collapse extras') : t('Expand all days')}
            </button>
          </div>
        </div>

        <div className="itinerary-timeline">
          {tour.itinerary.map((day, i) => {
            const dayDate = formatDayDate(trip?.date, i, language);
            const hasStay = i < tour.durationDays - 1 && stayItems.length > 0;
            const hasTransport = i === 0 && transportItems.length > 0;
            const hasMeals = mealItems.length > 0;
            const spotlight =
              daySpotlights[tour.id]?.[i] ??
              getFallbackSpotlight(day.title, tour.destination);
            const isOpen = Boolean(openDays[i]);

            return (
              <div
                key={day.day}
                className={`timeline-item${isOpen ? ' is-open' : ''}`}
              >
                <div className="timeline-rail" aria-hidden="true">
                  <span className="timeline-node">
                    {localizeDigits(String(i + 1).padStart(2, '0'))}
                  </span>
                </div>

                <div className="timeline-card">
                  <details open={isOpen}>
                    <summary
                      onClick={(event) => {
                        event.preventDefault();
                        setOpenDays((prev) => ({
                          ...prev,
                          [i]: !prev[i],
                        }));
                      }}
                    >
                      <div className="summary-main">
                        <div className="summary-badges">
                          <span className="day-badge">{t(day.day)}</span>
                          {dayDate && (
                            <span className="day-date-pill">{dayDate.pretty}</span>
                          )}
                          <span className="day-pace-pill">
                            {t(spotlight.pace)}
                          </span>
                        </div>
                        <span className="day-title">{t(day.title)}</span>
                      </div>
                      <span className="summary-chevron" aria-hidden="true">
                        ⌄
                      </span>
                    </summary>

                    <div className="timeline-body">
                      <p className="day-narrative">{t(day.body)}</p>

                      {!!day.slots?.length && (
                        <div className="public-day-schedule">
                          <h4>{t('Day & night schedule')}</h4>
                          <div className="rhythm-list">
                            {day.slots.map((slot, slotIndex) => (
                              <div
                                className="rhythm-row"
                                key={`${slot.time}-${slotIndex}`}
                              >
                                <span className="rhythm-time">
                                  {localizeDigits(slot.time)} · {t(slot.window)}
                                </span>
                                <p>{t(slot.activity)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="day-highlights-grid">
                        {day.location && (
                          <div className="day-chip chip-neutral">
                            <span className="chip-kicker">⌖ {t('Location')}</span>
                            <strong>{t(day.location)}</strong>
                          </div>
                        )}
                        {hasTransport && (
                          <div className="day-chip chip-sky">
                            <span className="chip-kicker">
                              ↗ {t('Travel')}
                            </span>
                            <strong>
                              {transportItems.map((item) => t(item)).join(', ')}
                            </strong>
                          </div>
                        )}
                        {hasStay && (
                          <div className="day-chip chip-mint">
                            <span className="chip-kicker">
                              ✦ {t('Overnight')}
                            </span>
                            <strong>
                              {stayItems.map((item) => t(item)).join(', ')}
                            </strong>
                          </div>
                        )}
                        {hasMeals && (
                          <div className="day-chip chip-amber">
                            <span className="chip-kicker">
                              ♧ {t('Meals')}
                            </span>
                            <strong>
                              {mealItems.map((item) => t(item)).join(', ')}
                            </strong>
                          </div>
                        )}
                        <div className="day-chip chip-neutral">
                          <span className="chip-kicker">◌ {t('Stop')}</span>
                          <strong>
                            {t(tour.destination)}
                            {dayDate && ` · ${localizeDigits(dayDate.iso)}`}
                          </strong>
                        </div>
                      </div>

                      <div className="timeline-card-footer">
                        <span className="day-tip-preview">
                          <b>{t('Ostad tip:')}</b> {t(spotlight.tip)}
                        </span>
                        <button
                          type="button"
                          className="day-popup-trigger"
                          onClick={() => setActivePopupIndex(i)}
                        >
                          {t('Full day guide ↗')}
                        </button>
                      </div>
                    </div>
                  </details>

                  {!isOpen && (
                    <div className="timeline-collapsed-bar">
                      <div className="collapsed-tags">
                        {hasTransport && <span>↗ {t('Transport')}</span>}
                        {hasStay && <span>✦ {t('Overnight stay')}</span>}
                        {hasMeals && <span>♧ {t('Meals included')}</span>}
                      </div>
                      <button
                        type="button"
                        className="day-quick-popup"
                        onClick={() => setActivePopupIndex(i)}
                      >
                        {t('Quick view ↗')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="trip-costs">
        <section>
          <h3>{t('What’s included')}</h3>
          {categories.map((group) => (
            <p key={group}>
              <strong>✓ {t(group)}</strong>{' '}
              {tour.inclusions
                .filter((item) => category(item) === group)
                .map((item) => t(item))
                .join(', ')}
            </p>
          ))}
        </section>
        <section>
          <h3>{t('What’s not included')}</h3>
          <p>{t('Budget separately for these extras.')}</p>
          {tour.exclusions.map((item) => (
            <p key={item}>× {t(item)}</p>
          ))}
        </section>
      </div>

      {activeDay && activeSpotlight && activePopupIndex !== null && (
        <div
          className="day-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setActivePopupIndex(null);
          }}
        >
          <div
            className="day-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="day-modal-title"
          >
            <div
              className="day-modal-hero"
              style={{
                backgroundImage: `url(${tour.coverImage.url})`,
              }}
            >
              <div className="day-modal-hero-scrim" />
              <button
                type="button"
                className="day-modal-close"
                aria-label={t('Close day details')}
                onClick={() => setActivePopupIndex(null)}
              >
                ×
              </button>
              <div className="day-modal-hero-copy">
                <div className="day-modal-pills">
                  <span className="modal-day-pill">{t(activeDay.day)}</span>
                  {activeDayDate && (
                    <span className="modal-date-pill">
                      {activeDayDate.pretty} · {localizeDigits(activeDayDate.iso)}
                    </span>
                  )}
                  <span className="modal-pace-pill">
                    {t(activeSpotlight.pace)}
                  </span>
                </div>
                <h3 id="day-modal-title">{t(activeDay.title)}</h3>
                <p>
                  {t(tour.title)} · {t(tour.destination)}
                </p>
              </div>
            </div>

            <div className="day-modal-body">
              <p className="day-modal-lead">{t(activeDay.body)}</p>

              <div className="day-modal-rhythm">
                <h4>
                  {t(
                    activeDay.slots?.length
                      ? 'Day & night schedule'
                      : 'How the day flows',
                  )}
                </h4>
                <div className="rhythm-list">
                  {activeDay.slots?.length
                    ? activeDay.slots.map((slot, slotIndex) => (
                        <div
                          key={`${slot.time}-${slotIndex}`}
                          className="rhythm-row"
                        >
                          <span className="rhythm-time">
                            {localizeDigits(slot.time)} · {t(slot.window)}
                          </span>
                          <p>{t(slot.activity)}</p>
                        </div>
                      ))
                    : activeSpotlight.moments.map((moment) => (
                        <div key={moment.time} className="rhythm-row">
                          <span className="rhythm-time">{t(moment.time)}</span>
                          <p>{t(moment.detail)}</p>
                        </div>
                      ))}
                </div>
              </div>

              <div className="day-highlights-grid">
                {activeDay.location && (
                  <div className="day-chip chip-neutral">
                    <span className="chip-kicker">⌖ {t('Location')}</span>
                    <strong>{t(activeDay.location)}</strong>
                  </div>
                )}
                {activePopupIndex === 0 && trip && (
                  <div className="day-chip chip-sky">
                    <span className="chip-kicker">
                      ↗ {t('Meeting point')}
                    </span>
                    <strong>{t(trip.meetingPoint)}</strong>
                  </div>
                )}
                {activePopupIndex === 0 && transportItems.length > 0 && (
                  <div className="day-chip chip-sky">
                    <span className="chip-kicker">↗ {t('Transport')}</span>
                    <strong>
                      {transportItems.map((item) => t(item)).join(', ')}
                    </strong>
                  </div>
                )}
                {activePopupIndex < tour.durationDays - 1 &&
                  stayItems.length > 0 && (
                    <div className="day-chip chip-mint">
                      <span className="chip-kicker">
                        ✦ {t('Overnight stay')}
                      </span>
                      <strong>
                        {stayItems.map((item) => t(item)).join(', ')}
                      </strong>
                    </div>
                  )}
                {mealItems.length > 0 && (
                  <div className="day-chip chip-amber">
                    <span className="chip-kicker">
                      ♧ {t('Package meals')}
                    </span>
                    <strong>
                      {mealItems.map((item) => t(item)).join(', ')}
                    </strong>
                  </div>
                )}
              </div>

              <div className="day-modal-tip">
                <span className="tip-icon" aria-hidden="true">
                  ✦
                </span>
                <div>
                  <strong>{t('Local Ostad tip')}</strong>
                  <p>{t(activeSpotlight.tip)}</p>
                </div>
              </div>
            </div>

            <div className="day-modal-footer">
              <div className="day-modal-pager">
                <button
                  type="button"
                  className="outline-button modal-nav-btn"
                  disabled={activePopupIndex === 0}
                  onClick={() =>
                    setActivePopupIndex((curr) =>
                      curr !== null && curr > 0 ? curr - 1 : curr,
                    )
                  }
                >
                  {t('← Prev day')}
                </button>
                <span className="modal-step-count">
                  {language === 'bn'
                    ? `দিন ${localizeDigits(activePopupIndex + 1)} / ${localizeDigits(tour.itinerary.length)}`
                    : `Day ${activePopupIndex + 1} of ${tour.itinerary.length}`}
                </span>
                <button
                  type="button"
                  className="outline-button modal-nav-btn"
                  disabled={activePopupIndex === tour.itinerary.length - 1}
                  onClick={() =>
                    setActivePopupIndex((curr) =>
                      curr !== null && curr < tour.itinerary.length - 1
                        ? curr + 1
                        : curr,
                    )
                  }
                >
                  {t('Next day →')}
                </button>
              </div>
              <a
                href="#booking"
                className="primary-button"
                onClick={() => setActivePopupIndex(null)}
              >
                {t('Reserve this tour ↓')}
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
