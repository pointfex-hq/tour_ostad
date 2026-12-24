'use client';

import './booking-flow.css';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Tour } from '@/lib/types';
import { api } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';

type ParticipantType = 'adult' | 'child' | 'infant';

type ParticipantCountFieldProps = {
  type: ParticipantType;
  label: string;
  priceHint: string;
  value: number;
  min: number;
  max: number;
  presets: number[];
  onChange: (next: number) => void;
};

const MAX_PARTICIPANTS = 50;

function apiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const detail = error.error;
    if (
      detail &&
      typeof detail === 'object' &&
      'message' in detail &&
      typeof detail.message === 'string'
    ) {
      return detail.message;
    }
  }
  return 'We could not create your seat hold. Please try again.';
}

const FIELD_CONFIG: Record<
  ParticipantType,
  { min: number; presets: number[] }
> = {
  adult: { min: 1, presets: [1, 2, 3, 4, 5, 6, 8, 10] },
  child: { min: 0, presets: [0, 1, 2, 3, 4, 5, 6] },
  infant: { min: 0, presets: [0, 1, 2, 3, 4] },
};

function ParticipantCountField({
  type,
  label,
  priceHint,
  value,
  min,
  max,
  presets,
  onChange,
}: ParticipantCountFieldProps) {
  const { t, localizeDigits } = useLanguage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [validationError, setValidationError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const listboxId = useId();

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  function commitNumber(next: number) {
    const clamped = Math.min(max, Math.max(min, next));
    setDraft(String(clamped));
    setValidationError('');
    onChange(clamped);
  }

  function handleTyping(raw: string) {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    setDraft(digitsOnly);

    if (digitsOnly === '') {
      setValidationError(min > 0 ? `Min ${min} required` : '');
      return;
    }

    const parsed = Number.parseInt(digitsOnly, 10);
    if (Number.isNaN(parsed)) return;

    if (parsed < min) {
      setValidationError(`At least ${min} ${type} required`);
      return;
    }

    if (parsed > max) {
      setDraft(String(max));
      setValidationError(`Max ${max} per booking`);
      onChange(max);
      return;
    }

    setValidationError('');
    onChange(parsed);
  }

  function handleBlur() {
    if (draft === '') {
      commitNumber(min);
      return;
    }
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed) || parsed < min) {
      commitNumber(min);
      return;
    }
    commitNumber(parsed);
  }

  return (
    <div
      ref={rootRef}
      className={`count-field${open ? ' is-open' : ''}${validationError ? ' is-invalid' : ''}`}
    >
      <div className="count-field-head">
        <label htmlFor={inputId}>{label}</label>
        <span className="count-price-hint">{priceHint}</span>
      </div>
      <div className="count-controls">
        <button
          type="button"
          className="count-step"
          aria-label={`Decrease ${type} count`}
          disabled={value <= min}
          onClick={() => commitNumber(value - 1)}
        >
          −
        </button>
        <input
          ref={inputRef}
          id={inputId}
          name={`participants_${type}`}
          className="count-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={label}
          aria-invalid={Boolean(validationError)}
          value={draft}
          onChange={(event) => handleTyping(event.target.value)}
          onBlur={handleBlur}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              commitNumber(value + 1);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              commitNumber(value - 1);
            }
          }}
        />
        <button
          type="button"
          className="count-step"
          aria-label={`Increase ${type} count`}
          disabled={value >= max}
          onClick={() => commitNumber(value + 1)}
        >
          +
        </button>
        <button
          type="button"
          className="count-dropdown-toggle"
          aria-label={`Choose ${type} count from presets`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          onClick={() => setOpen((current) => !current)}
        >
          <span className="dropdown-chevron" aria-hidden="true">
            ⌄
          </span>
        </button>
      </div>
      {open && (
        <div className="dropdown-menu" id={listboxId} role="listbox" aria-label={label}>
          {presets.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === value}
              className={`dropdown-option${option === value ? ' selected' : ''}`}
              onClick={() => {
                commitNumber(option);
                setOpen(false);
              }}
            >
              <span>{localizeDigits(option)}</span>
              {option === value && (
                <span className="option-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {validationError && (
        <p className="count-field-error" role="alert">
          {t(validationError)}
        </p>
      )}
    </div>
  );
}

export function BookingFlow({ tour }: { tour: Tour }) {
  const { t, language, formatNumber, localizeDigits } = useLanguage();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState({ adult: 1, child: 0, infant: 0 });
  const [contact, setContact] = useState({ name: '', email: '', mobile: '' });
  const holdAttempt = useRef<{ key: string; payload: string } | null>(null);

  const departure = tour.departures[0];
  const paidSeats = counts.adult + counts.child;
  const totalTravellers = paidSeats + counts.infant;
  const total =
    counts.adult * departure.prices.adult +
    counts.child * departure.prices.child +
    counts.infant * departure.prices.infant;
  const exceedsSeatsLeft = totalTravellers > departure.seatsLeft;

  async function hold() {
    if (counts.adult < 1) {
      setError('At least 1 adult is required to reserve a tour.');
      return;
    }
    if (totalTravellers > MAX_PARTICIPANTS) {
      setError('A booking can include at most 50 travellers.');
      return;
    }
    const normalizedContact = {
      name: contact.name.trim(),
      email: contact.email.trim(),
      mobile: contact.mobile.trim(),
    };
    if (
      normalizedContact.name.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact.email) ||
      normalizedContact.mobile.length < 8 ||
      normalizedContact.mobile.length > 20
    ) {
      setError('Enter a valid contact name, email, and mobile number.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = {
        departureId: departure.id,
        participants: counts,
        contact: normalizedContact,
      };
      const serializedPayload = JSON.stringify(payload);
      if (holdAttempt.current?.payload !== serializedPayload) {
        holdAttempt.current = { key: crypto.randomUUID(), payload: serializedPayload };
      }
      const idempotencyKey = holdAttempt.current.key;
      const result = await api.createHold(payload, idempotencyKey);
      const booking = {
        id: result.bookingId,
        reference: result.reference,
        tour,
        departure,
        status: result.status,
        paymentStatus: 'Pending' as const,
        participants: counts,
        total: { amount: result.price.total, currency: result.price.currency },
        holdExpiresAt: result.hold.expiresAt,
      };
      try {
        window.sessionStorage.setItem(
          'tour-ostad-active-checkout',
          JSON.stringify({
            ...booking,
            idempotencyKey,
          }),
        );
      } catch {
        setError('Your seats were held, but this browser could not save checkout details. Enable session storage and try again.');
        return;
      }
      router.push(`/checkout/${booking.id}`);
    } catch (holdError) {
      setError(apiErrorMessage(holdError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="booking-card">
      <div className="stepper">
        <span className={step >= 1 ? 'active' : ''}>1 {t('Details')}</span>
        <span className={step >= 2 ? 'active' : ''}>2 {t('Review')}</span>
        <span className={step >= 3 ? 'active' : ''}>3 {t('Payment')}</span>
      </div>

      {step === 1 && (
        <>
          <h2>{t('Reserve your story')}</h2>
          <p>
            {t(
              'Choose your group size and enter your lead contact details. Your seats will be held for 15 minutes at the next step.',
            )}
          </p>

          <div className="count-grid">
            {(['adult', 'child', 'infant'] as const).map((type) => {
              const price = departure.prices[type];
              const priceHint =
                price > 0 ? `৳ ${formatNumber(price)}` : t('Free');
              return (
                <ParticipantCountField
                  key={type}
                  type={type}
                  label={t(type)}
                  priceHint={priceHint}
                  value={counts[type]}
                  min={FIELD_CONFIG[type].min}
                  max={MAX_PARTICIPANTS}
                  presets={FIELD_CONFIG[type].presets}
                  onChange={(next) =>
                    setCounts((prev) => ({ ...prev, [type]: next }))
                  }
                />
              );
            })}
          </div>

          <div className="booking-contact-grid">
            <label>
              <span>{t('Contact name')}</span>
              <input
                type="text"
                autoComplete="name"
                maxLength={160}
                value={contact.name}
                onChange={(event) =>
                  setContact((previous) => ({ ...previous, name: event.target.value }))
                }
              />
            </label>
            <label>
              <span>{t('Email address')}</span>
              <input
                type="email"
                autoComplete="email"
                maxLength={254}
                value={contact.email}
                onChange={(event) =>
                  setContact((previous) => ({ ...previous, email: event.target.value }))
                }
              />
            </label>
            <label>
              <span>{t('Mobile number')}</span>
              <input
                type="tel"
                autoComplete="tel"
                minLength={8}
                maxLength={20}
                value={contact.mobile}
                onChange={(event) =>
                  setContact((previous) => ({ ...previous, mobile: event.target.value }))
                }
              />
            </label>
          </div>

          <div className="booking-live-summary">
            <span>
              {localizeDigits(counts.adult)} {t('adults')}
              {counts.child > 0
                ? ` + ${localizeDigits(counts.child)} ${t('children')}`
                : ''}
              {counts.infant > 0
                ? ` + ${localizeDigits(counts.infant)} ${t('infant')}`
                : ''}{' '}
              · {localizeDigits(totalTravellers)} {t('total')}
            </span>
            <strong>৳ {formatNumber(total)}</strong>
          </div>

          {exceedsSeatsLeft && (
            <p className="booking-capacity-note" role="status">
              {language === 'bn' ? (
                <>
                  এই যাত্রায় বর্তমানে{' '}
                  <b>{localizeDigits(departure.seatsLeft)} টি আসন বাকি</b> আছে। {localizeDigits(totalTravellers)} জনের বড় দলের জন্য আপনি চাইলে এগিয়ে যেতে পারেন অথবা{' '}
                  <Link
                    href={
                      '/custom-tour?destination=' +
                      encodeURIComponent(tour.destination)
                    }
                  >
                    {t('request a private group plan')}
                  </Link>
                  ।
                </>
              ) : (
                <>
                  This departure currently has{' '}
                  <b>{departure.seatsLeft} seats left</b>. For a larger group of{' '}
                  {totalTravellers}, you can still continue or{' '}
                  <Link
                    href={
                      '/custom-tour?destination=' +
                      encodeURIComponent(tour.destination)
                    }
                  >
                    request a private group plan
                  </Link>
                  .
                </>
              )}
            </p>
          )}

          <button
            type="button"
            className="primary-button full"
            disabled={counts.adult < 1}
            onClick={() => setStep(2)}
          >
            {t('Review booking')}
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <h2>{t('Check the details')}</h2>
          <div className="price-breakdown">
            <span>
              {localizeDigits(counts.adult)} {t('adults')} +{' '}
              {localizeDigits(counts.child)} {t('children')}
              {counts.infant > 0
                ? ` + ${localizeDigits(counts.infant)} ${t('infant')}`
                : ''}
            </span>
            <strong>৳ {formatNumber(total)}</strong>
            <small>
              {t('Server total will be confirmed when the hold is created.')}
            </small>
          </div>
          {error && <p className="form-error">{t(error)}</p>}
          <div className="button-row">
            <button
              type="button"
              className="soft-button"
              onClick={() => setStep(1)}
            >
              {t('Back')}
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={hold}
              disabled={busy}
            >
              {busy ? t('Holding seats...') : t('Hold seats for 15 minutes')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
