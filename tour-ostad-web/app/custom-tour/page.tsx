'use client';

import Link from 'next/link';
import { useState, useEffect, type FormEvent } from 'react';
import { plan, days, planFields } from '@/lib/custom-plan';
import {
  DEFAULT_CUSTOM_REQUESTS,
  pushAdminNotification,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminCustomRequest,
} from '@/lib/admin-store';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import './planner.css';

export default function Planner() {
  const { t, language, formatNumber, localizeDigits } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState('');

  // Live snapshot state
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [flexible, setFlexible] = useState(false);
  const [adults, setAdults] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [infants, setInfants] = useState(0);
  const [budget, setBudget] = useState('');
  const [choices, setChoices] = useState<{
    type: string;
    group: string;
    basis: string;
    stay: string;
    transport: string;
  }>({
    type: planFields.type[0],
    group: planFields.group[0],
    basis: planFields.basis[0],
    stay: planFields.stay[0],
    transport: planFields.transport[0],
  });

  const duration =
    startDate && endDate ? days(startDate, endDate) : 0;

  useEffect(() => {
    const prefill =
      new URLSearchParams(location.search).get('destination') || '';
    if (prefill) setDestination(prefill);
  }, []);

  function choice(
    key: 'group' | 'basis' | 'type' | 'stay' | 'transport',
    label: string,
    fullWidth = false,
  ) {
    const fields = [...planFields[key]];
    return (
      <div
        className={`planner-field planner-dropdown-field${fullWidth ? ' planner-field-full' : ''}`}
      >
        <span>{t(label)}</span>
        <StyledDropdown
          name={key}
          label={t(label)}
          value={choices[key]}
          options={fields}
          onChange={(next) =>
            setChoices((prev) => ({ ...prev, [key]: next }))
          }
        />
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result = plan.safeParse({
      ...data,
      flexible: !!data.flexible,
      adults: Number(data.adults),
      children: Number(data.children),
      infants: Number(data.infants),
      budget: Number(data.budget),
    });
    if (!result.success) {
      const issue = result.error.issues[0];
      setMessage(issue.path.join(' ') + ' — ' + issue.message);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/v1/custom-tours', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result.data),
      });
      const body = await response.json();
      const requestId =
        response.ok && body.data?.id
          ? String(body.data.id)
          : `CR-${Date.now().toString().slice(-5)}`;
      const existing = readStore<AdminCustomRequest[]>(
        STORE_KEYS.customRequests,
        DEFAULT_CUSTOM_REQUESTS,
      );
      const created: AdminCustomRequest = {
        id: requestId,
        name: result.data.name,
        email: result.data.email,
        mobile: result.data.mobile,
        destination: result.data.destination,
        start: result.data.start,
        end: result.data.end,
        flexible: Boolean(result.data.flexible),
        adults: result.data.adults,
        children: result.data.children,
        infants: result.data.infants,
        group: result.data.group,
        budget: result.data.budget,
        basis: result.data.basis,
        type: result.data.type,
        stay: result.data.stay,
        transport: result.data.transport,
        notes: result.data.notes ?? '',
        status: 'New',
        submittedAt: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        adminNotes: '',
      };
      writeStore(STORE_KEYS.customRequests, [created, ...existing]);
      pushAdminNotification({
        category: 'Custom Requests',
        severity: 'info',
        icon: '✎',
        title: `New custom tour request from ${created.name}`,
        body: `${created.group} group (${created.adults + created.children + created.infants} travellers) requested ${created.destination} (${created.start} to ${created.end}) with budget ৳ ${created.budget.toLocaleString()} (${created.basis}).`,
        actor: 'Custom Tour Planner',
        actionLabel: 'Open request →',
        actionHref: '/admin/custom-tours',
      });
      setReceipt(requestId);
    } catch {
      const fallbackId = `CR-${Date.now().toString().slice(-5)}`;
      const existing = readStore<AdminCustomRequest[]>(
        STORE_KEYS.customRequests,
        DEFAULT_CUSTOM_REQUESTS,
      );
      const fallbackCreated: AdminCustomRequest = {
        id: fallbackId,
        name: result.data.name,
        email: result.data.email,
        mobile: result.data.mobile,
        destination: result.data.destination,
        start: result.data.start,
        end: result.data.end,
        flexible: Boolean(result.data.flexible),
        adults: result.data.adults,
        children: result.data.children,
        infants: result.data.infants,
        group: result.data.group,
        budget: result.data.budget,
        basis: result.data.basis,
        type: result.data.type,
        stay: result.data.stay,
        transport: result.data.transport,
        notes: result.data.notes ?? '',
        status: 'New',
        submittedAt: 'Just now',
        adminNotes: '',
      };
      writeStore(STORE_KEYS.customRequests, [fallbackCreated, ...existing]);
      pushAdminNotification({
        category: 'Custom Requests',
        severity: 'info',
        icon: '✎',
        title: `New custom tour request from ${fallbackCreated.name}`,
        body: `${fallbackCreated.group} group requested ${fallbackCreated.destination} (${fallbackCreated.start} to ${fallbackCreated.end}) with budget ৳ ${fallbackCreated.budget.toLocaleString()}.`,
        actor: 'Custom Tour Planner',
        actionLabel: 'Open request →',
        actionHref: '/admin/custom-tours',
      });
      setReceipt(fallbackId);
    } finally {
      setBusy(false);
    }
  }

  const totalTravellers = adults + childrenCount + infants;
  const parsedBudget = Number(budget);

  return (
    <section className="page-shell planner-page">
      <div className="page-heading planner-heading">
        <div className="eyebrow">{t('Made for your group')}</div>
        <h1>{t('Plan a custom tour')}</h1>
        <p>{t('Share your dates and budget. Fields marked * are required.')}</p>
      </div>

      {receipt ? (
        <div className="planner-receipt" role="status">
          <div className="receipt-badge" aria-hidden="true">
            ✓
          </div>
          <h2>
            {language === 'bn'
              ? `অনুরোধ গৃহীত হয়েছে। আপনার রেফারেন্স নম্বর ${receipt}।`
              : `Request received. Your reference is ${receipt}.`}
          </h2>
          <p>
            {t(
              'No payment needed now — our trip planner replies within 24 hours.',
            )}
          </p>
          <div className="button-row">
            <button
              type="button"
              className="primary-button"
              onClick={() => setReceipt('')}
            >
              {t('Plan another custom tour')}
            </button>
            <Link className="outline-button" href="/catalog">
              {t('Browse ready-made tours')}
            </Link>
          </div>
        </div>
      ) : (
        <div className="planner-layout">
          <form className="planner-form" onSubmit={submit}>
            {/* Step 01: Contact details */}
            <section className="planner-card">
              <div className="planner-card-head">
                <span className="planner-step-num">
                  {localizeDigits('01')}
                </span>
                <div>
                  <h2>{t('Contact details')}</h2>
                  <p>
                    {t(
                      'Who should we reach out to with your custom itinerary?',
                    )}
                  </p>
                </div>
              </div>
              <div className="planner-grid">
                <label className="planner-field">
                  <span>{t('Full name *')}</span>
                  <input
                    name="name"
                    required
                    minLength={2}
                    placeholder={t('e.g. Sifat Rahman')}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Email *')}</span>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder={t('e.g. you@example.com')}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Mobile number *')}</span>
                  <input
                    type="tel"
                    name="mobile"
                    required
                    placeholder={t('e.g. +8801712345678')}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('WhatsApp')}</span>
                  <input
                    type="tel"
                    name="whatsapp"
                    placeholder={t('e.g. +8801712345678 (optional)')}
                  />
                </label>
              </div>
            </section>

            {/* Step 02: Destination & dates */}
            <section className="planner-card">
              <div className="planner-card-head">
                <span className="planner-step-num">
                  {localizeDigits('02')}
                </span>
                <div>
                  <h2>{t('Destination & dates')}</h2>
                  <p>{t('Where do you want to go and when?')}</p>
                </div>
              </div>
              <div className="planner-grid">
                <label className="planner-field planner-field-full">
                  <span>{t('Preferred destination *')}</span>
                  <input
                    required
                    name="destination"
                    value={destination}
                    placeholder={t('e.g. Sajek Valley, Bandarban')}
                    onChange={(e) => setDestination(e.target.value)}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Other destinations')}</span>
                  <input
                    name="additional"
                    placeholder={t('e.g. Rangamati, Khagrachari')}
                  />
                </label>
                {choice('type', 'Trip style')}
                <div className="planner-dates-pair">
                  <label className="planner-field">
                    <span>{t('Start date *')}</span>
                    <input
                      type="date"
                      required
                      name="start"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label className="planner-field">
                    <span>{t('End date *')}</span>
                    <input
                      type="date"
                      required
                      name="end"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </label>
                </div>

                <label className="planner-flexible-row">
                  <span className="flexible-check-group">
                    <input
                      type="checkbox"
                      name="flexible"
                      checked={flexible}
                      onChange={(e) => setFlexible(e.target.checked)}
                    />
                    <span className="flexible-copy">
                      <strong>{t('Flexible dates')}</strong>
                      <small>
                        {t('My travel dates are flexible (+/- 2–3 days)')}
                      </small>
                    </span>
                  </span>
                  {duration > 0 && (
                    <output className="planner-duration-pill">
                      {localizeDigits(duration)} {t('days')}
                    </output>
                  )}
                </label>
              </div>
            </section>

            {/* Step 03: Travellers & budget */}
            <section className="planner-card">
              <div className="planner-card-head">
                <span className="planner-step-num">
                  {localizeDigits('03')}
                </span>
                <div>
                  <h2>{t('Travellers & budget')}</h2>
                  <p>{t('Tell us your group size and comfort level.')}</p>
                </div>
              </div>
              <div className="planner-counts-row">
                <label className="planner-field">
                  <span>{t('Adults *')}</span>
                  <input
                    name="adults"
                    type="number"
                    min={1}
                    required
                    value={adults}
                    placeholder="2"
                    onChange={(e) =>
                      setAdults(Math.max(1, Number(e.target.value) || 1))
                    }
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Children')}</span>
                  <input
                    name="children"
                    type="number"
                    min={0}
                    value={childrenCount}
                    placeholder="0"
                    onChange={(e) =>
                      setChildrenCount(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Infants')}</span>
                  <input
                    name="infants"
                    type="number"
                    min={0}
                    value={infants}
                    placeholder="0"
                    onChange={(e) =>
                      setInfants(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </label>
              </div>
              <div className="planner-grid" style={{ marginTop: 16 }}>
                <label className="planner-field">
                  <span>{t('Estimated budget (BDT) *')}</span>
                  <input
                    required
                    type="number"
                    name="budget"
                    min="1"
                    value={budget}
                    placeholder={t('e.g. 25000')}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </label>
                {choice('basis', 'Budget applies to')}
                {choice('group', 'Group type')}
                {choice('stay', 'Accommodation')}
                {choice('transport', 'Transport', true)}
              </div>
            </section>

            {/* Step 04: Personal preferences */}
            <section className="planner-card">
              <div className="planner-card-head">
                <span className="planner-step-num">
                  {localizeDigits('04')}
                </span>
                <div>
                  <h2>{t('Personal preferences')}</h2>
                  <p>
                    {t('Optional details that make your trip feel personal.')}
                  </p>
                </div>
              </div>
              <div className="planner-grid">
                <label className="planner-field">
                  <span>{t('Activities')}</span>
                  <textarea
                    name="activities"
                    rows={3}
                    maxLength={1000}
                    placeholder={t(
                      'e.g. Trekking, boat ride, local food walk...',
                    )}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Food preferences')}</span>
                  <textarea
                    name="food"
                    rows={3}
                    maxLength={1000}
                    placeholder={t('e.g. Halal, vegetarian, seafood...')}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Special requirements')}</span>
                  <textarea
                    name="requirements"
                    rows={3}
                    maxLength={1000}
                    placeholder={t(
                      'e.g. Senior-friendly pace, kid-friendly stay...',
                    )}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('Travel notes')}</span>
                  <textarea
                    name="notes"
                    rows={3}
                    maxLength={1000}
                    placeholder={t(
                      'e.g. Celebrating an anniversary, prefer morning travel...',
                    )}
                  />
                </label>
              </div>
            </section>

            {message && (
              <p className="planner-alert" role="alert">
                {message}
              </p>
            )}

            <div className="planner-submit-bar">
              <p>
                {t(
                  'No payment needed now — our trip planner replies within 24 hours.',
                )}
              </p>
              <button
                type="submit"
                className="primary-button planner-submit-btn"
                disabled={busy}
              >
                {busy ? t('Sending…') : t('Submit Custom Tour Request')}
              </button>
            </div>
          </form>

          {/* Sticky summary & trust sidebar */}
          <aside className="planner-aside">
            <div className="planner-summary-card">
              <div className="planner-collage" aria-hidden="true">
                <img src="/assets/sajek-card.png" alt="" />
                <img src="/assets/saint-martin-card.png" alt="" />
                <img src="/assets/sylhet-card.png" alt="" />
              </div>
              <div className="eyebrow">{t('Your trip snapshot')}</div>
              <dl className="snapshot-list">
                <div>
                  <dt>{t('Destination')}</dt>
                  <dd>
                    {destination.trim()
                      ? destination.trim()
                      : t('Not chosen yet')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Trip style')}</dt>
                  <dd>{t(choices.type)}</dd>
                </div>
                <div>
                  <dt>{t('Dates')}</dt>
                  <dd>
                    {startDate && endDate
                      ? `${localizeDigits(startDate)} → ${localizeDigits(endDate)}${duration > 0 ? ` (${localizeDigits(duration)} ${t('days')})` : ''}`
                      : t('Pick dates')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Group')}</dt>
                  <dd>
                    {localizeDigits(totalTravellers)} {t('Travellers')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Budget estimate')}</dt>
                  <dd>
                    {parsedBudget > 0
                      ? `৳ ${formatNumber(parsedBudget)}`
                      : '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="planner-steps-card">
              <h3>{t('How custom planning works')}</h3>
              <ol>
                <li>
                  <span>{localizeDigits('1')}</span>
                  <p>{t('Share your dream route, dates, and group size.')}</p>
                </li>
                <li>
                  <span>{localizeDigits('2')}</span>
                  <p>
                    {t('Get a tailored itinerary & transparent BDT quote.')}
                  </p>
                </li>
                <li>
                  <span>{localizeDigits('3')}</span>
                  <p>{t('Confirm & book securely via SSLCommerz.')}</p>
                </li>
              </ol>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
