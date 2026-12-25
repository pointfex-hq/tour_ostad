'use client';

import './checkout.css';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { demoBooking } from '@/lib/mock-data';
import type { Booking } from '@/lib/types';
import { api, type BookingParticipantInput } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';

function paymentErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const detail = error.error;
    if (detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string') {
      return detail.message;
    }
  }
  return 'Could not start SSLCommerz checkout. Please try again.';
}

function formatRange(start: string, end: string, language: 'en' | 'bn') {
  const locale = language === 'bn' ? 'bn-BD' : 'en-US';
  const startDate = new Date(Date.parse(start));
  const endDate = new Date(Date.parse(end));
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${start} – ${end}`;
  }
  const s = startDate.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const e = endDate.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return `${s} – ${e}`;
}

export default function CheckoutPage() {
  const { t, language, formatNumber, localizeDigits } = useLanguage();
  const [booking, setBooking] = useState<Booking>(demoBooking);
  const [busy, setBusy] = useState(false);
  const [tranId, setTranId] = useState('');
  const [error, setError] = useState('');
  const [paymentResult, setPaymentResult] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [holdIdempotencyKey, setHoldIdempotencyKey] = useState('');
  const [participantNames, setParticipantNames] = useState<string[]>([]);

  useEffect(() => {
    const payment = new URLSearchParams(window.location.search).get('payment');
    if (payment === 'success' || payment === 'failed' || payment === 'cancelled' || payment === 'review') {
      setPaymentResult(payment);
    }
    try {
      const raw = window.sessionStorage.getItem('tour-ostad-active-checkout');
      if (raw) {
        const parsed = JSON.parse(raw) as Booking & { idempotencyKey?: unknown };
        if (parsed?.tour && parsed?.departure && parsed?.participants && typeof parsed.id === 'string') {
          setBooking(parsed);
          setHoldIdempotencyKey(
            typeof parsed.idempotencyKey === 'string' ? parsed.idempotencyKey : '',
          );
          const types = (['adult', 'child', 'infant'] as const).flatMap((type) =>
            Array.from({ length: parsed.participants[type] }, () => type),
          );
          setParticipantNames(types.map(() => ''));
          if (parsed.holdExpiresAt) {
            const expiresAt = Date.parse(parsed.holdExpiresAt);
            if (!Number.isNaN(expiresAt)) {
              setSecondsLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
            }
          }
        }
      }
    } catch {
      // Fall back to demoBooking when sessionStorage is unavailable.
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const adultCount = booking.participants.adult;
  const childCount = booking.participants.child;
  const infantCount = booking.participants.infant;
  const totalTravellers = adultCount + childCount + infantCount;

  const adultSubtotal = adultCount * booking.departure.prices.adult;
  const childSubtotal = childCount * booking.departure.prices.child;
  const infantSubtotal = infantCount * booking.departure.prices.infant;
  const participantTypes: BookingParticipantInput['type'][] = (
    ['adult', 'child', 'infant'] as const
  ).flatMap((type) => Array.from({ length: booking.participants[type] }, () => type));

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timerLabel = `${localizeDigits(String(minutes).padStart(2, '0'))}:${localizeDigits(String(seconds).padStart(2, '0'))}`;

  const travellerParts: string[] = [];
  if (adultCount > 0) {
    travellerParts.push(
      language === 'bn'
        ? `${localizeDigits(adultCount)} ${t('adults')}`
        : `${adultCount} ${adultCount === 1 ? 'Adult' : 'Adults'}`,
    );
  }
  if (childCount > 0) {
    travellerParts.push(
      language === 'bn'
        ? `${localizeDigits(childCount)} ${t('children')}`
        : `${childCount} ${childCount === 1 ? 'Child' : 'Children'}`,
    );
  }
  if (infantCount > 0) {
    travellerParts.push(
      language === 'bn'
        ? `${localizeDigits(infantCount)} ${t('infant')}`
        : `${infantCount} ${infantCount === 1 ? 'Infant' : 'Infants'}`,
    );
  }

  async function pay() {
    if (!holdIdempotencyKey) {
      setError('Your seat hold could not be restored. Please start the booking again.');
      return;
    }
    const participantDetails: BookingParticipantInput[] = participantTypes.map((type, index) => ({
      name: participantNames[index]?.trim() ?? '',
      type,
    }));
    if (participantDetails.some((participant) => participant.name.length < 2)) {
      setError('Enter each traveller’s name before continuing to payment.');
      return;
    }
    setBusy(true);
    setError('');
    setTranId('');
    try {
      await api.submitBooking(booking.id, participantDetails, holdIdempotencyKey);
      const result = await api.initPayment(booking.id, 'Full');
      setTranId(result.tranId);
      window.location.assign(result.gatewayUrl);
    } catch (paymentError) {
      setError(paymentErrorMessage(paymentError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-shell checkout-page">
      <div className="page-heading">
        <div className="eyebrow">
          {t('Booking')} {booking.reference}
        </div>
        <h1>{t('Almost there.')}</h1>
        <p>
          {t(
            'Your seats are held for 15 minutes. Review the total, then continue securely with SSLCommerz.',
          )}
        </p>
      </div>

      <div className="stepper checkout-stepper">
        <span className="active">✓ {t('Details')}</span>
        <span className="active">✓ {t('Review')}</span>
        <span className="active">
          {localizeDigits('3')} {t('Payment')}
        </span>
      </div>

      <div className="checkout-layout">
        <div className="checkout-card">
          {/* Rich tour summary header */}
          <div className="checkout-tour-preview">
            <img
              className="checkout-tour-thumb"
              src={booking.tour.coverImage.url}
              alt={t(booking.tour.title)}
            />
            <div className="checkout-tour-info">
              <div className="checkout-tour-badges">
                <span className="checkout-badge-teal">
                  {t(booking.tour.tag)}
                </span>
                <span className="checkout-badge-ref">
                  #{booking.reference}
                </span>
              </div>
              <h2>{t(booking.tour.title)}</h2>
              <p className="checkout-tour-sub">
                <span>
                  ✦ {t(booking.tour.destination)} ·{' '}
                  {localizeDigits(booking.tour.durationDays)} {t('days')}
                </span>
                <Link href={`/tours/${booking.tour.slug}#booking`}>
                  {t('Edit group size')}
                </Link>
              </p>
            </div>
          </div>

          {/* Structured trip metadata grid */}
          <div className="checkout-meta-grid">
            <div className="checkout-meta-item">
              <span className="checkout-meta-label">◷ {t('Travel dates')}</span>
              <span className="checkout-meta-value">
                {formatRange(
                  booking.departure.date,
                  booking.departure.endDate,
                  language,
                )}
              </span>
              <span className="checkout-meta-sub">
                {localizeDigits(booking.tour.durationDays)} {t('days')}
              </span>
            </div>

            <div className="checkout-meta-item">
              <span className="checkout-meta-label">♧ {t('Travellers')}</span>
              <span className="checkout-meta-value">
                {travellerParts.join(', ')}
              </span>
              <span className="checkout-meta-sub">
                {localizeDigits(totalTravellers)} {t('total')}
              </span>
            </div>

            <div className="checkout-meta-item">
              <span className="checkout-meta-label">↗ {t('Meet at')}</span>
              <span className="checkout-meta-value">
                {t(booking.departure.meetingPoint)}
              </span>
            </div>

            <div className="checkout-meta-item is-highlight">
              <span className="checkout-meta-label">◌ {t('Seat hold')}</span>
              <span className="checkout-meta-value">
                {t('Held for 15 min')}
              </span>
              <span className="checkout-meta-sub">{timerLabel}</span>
            </div>
          </div>

          {/* Itemized fare breakdown */}
          <div className="checkout-fare-box">
            {adultCount > 0 && (
              <div className="checkout-fare-row">
                <span>
                  {localizeDigits(adultCount)}{' '}
                  {language === 'bn'
                    ? t('adults')
                    : adultCount === 1
                      ? 'Adult'
                      : 'Adults'}{' '}
                  × ৳ {formatNumber(booking.departure.prices.adult)}
                </span>
                <strong>৳ {formatNumber(adultSubtotal)}</strong>
              </div>
            )}
            {childCount > 0 && (
              <div className="checkout-fare-row">
                <span>
                  {localizeDigits(childCount)}{' '}
                  {language === 'bn'
                    ? t('children')
                    : childCount === 1
                      ? 'Child'
                      : 'Children'}{' '}
                  × ৳ {formatNumber(booking.departure.prices.child)}
                </span>
                <strong>৳ {formatNumber(childSubtotal)}</strong>
              </div>
            )}
            {infantCount > 0 && (
              <div className="checkout-fare-row">
                <span>
                  {localizeDigits(infantCount)}{' '}
                  {language === 'bn'
                    ? t('infant')
                    : infantCount === 1
                      ? 'Infant'
                      : 'Infants'}{' '}
                  ×{' '}
                  {booking.departure.prices.infant > 0
                    ? `৳ ${formatNumber(booking.departure.prices.infant)}`
                    : t('Free')}
                </span>
                <strong>৳ {formatNumber(infantSubtotal)}</strong>
              </div>
            )}

            <div className="checkout-fare-total">
              <span>{t('Total payable')}</span>
              <strong>৳ {formatNumber(booking.total.amount)}</strong>
            </div>
            <p className="checkout-fare-note">
              {t('Final total is revalidated by the backend before payment.')}
            </p>
          </div>

          <div className="checkout-participants">
            <h3>{t('Traveller names')}</h3>
            <p>{t('Enter the name for each traveller as it appears on their ID.')}</p>
            <div className="checkout-participant-grid">
              {participantTypes.map((type, index) => {
                const typeIndex =
                  participantTypes.slice(0, index).filter((previous) => previous === type).length + 1;
                return (
                  <label key={`${type}-${index}`}>
                    <span>
                      {t(type)} {localizeDigits(String(typeIndex))} {t('name')}
                    </span>
                    <input
                      type="text"
                      autoComplete="name"
                      maxLength={160}
                      value={participantNames[index] ?? ''}
                      onChange={(event) =>
                        setParticipantNames((previous) =>
                          previous.map((name, current) =>
                            current === index ? event.target.value : name,
                          ),
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* SSLCommerz-only payment button */}
          <div className="checkout-pay-block">
            <button
              type="button"
              className="primary-button full checkout-ssl-btn"
              onClick={pay}
              disabled={busy}
            >
              {busy
                ? t('Starting secure checkout...')
                : t('Pay with SSLCommerz')}
            </button>
            <p className="checkout-pay-methods">
              {t('Cards · Mobile Banking · Net Banking via SSLCommerz')}
            </p>
          </div>

          {tranId && (
            <p className="status" role="status">
              {language === 'bn'
                ? `পেমেন্ট প্রচেষ্টা ${tranId} তৈরি হয়েছে। SSLCommerz Hosted Checkout-এ যাওয়া হচ্ছে।`
                : `Payment attempt ${tranId} created. Redirecting to SSLCommerz Hosted Checkout.`}
            </p>
          )}
          {paymentResult && (
            <p className={paymentResult === 'success' || paymentResult === 'review' ? 'status' : 'form-error'} role="status">
              {paymentResult === 'success'
                ? t('Payment verified. Booking confirmation will follow the tour confirmation policy.')
                : paymentResult === 'cancelled'
                  ? t('Payment was cancelled. You can try again when ready.')
                  : paymentResult === 'review'
                    ? t('Payment received and is under verification. Please do not retry; contact support if needed.')
                    : t('Payment could not be verified. Please retry or contact support.')}
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
        </div>

        {/* Right trust & trip inclusions sidebar */}
        <aside className="checkout-aside">
          <div className="checkout-hold-card">
            <div className="checkout-hold-top">
              <h3>{t('Seat hold timer')}</h3>
              <span className="checkout-timer-pill" aria-live="off">
                {timerLabel}
              </span>
            </div>
            <p>
              {t(
                'Complete checkout before the timer expires to keep your reserved seats.',
              )}
            </p>
          </div>

          <div className="checkout-info-card">
            <h3>{t('Included in this trip')}</h3>
            <ul className="checkout-inclusions-list">
              {booking.tour.inclusions.map((item) => (
                <li key={item}>
                  <span className="checkout-check" aria-hidden="true">
                    ✓
                  </span>
                  <span>{t(item)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="checkout-info-card">
            <h3>{t('Payment safety')}</h3>
            <ul className="checkout-trust-list">
              <li>
                <span className="checkout-check" aria-hidden="true">
                  ✦
                </span>
                <span>
                  {t('Encrypted SSLCommerz Hosted Checkout redirect.')}
                </span>
              </li>
              <li>
                <span className="checkout-check" aria-hidden="true">
                  ✦
                </span>
                <span>
                  {t('No card, CVV, PIN, or OTP is ever stored by Tour Ostad.')}
                </span>
              </li>
              <li>
                <span className="checkout-check" aria-hidden="true">
                  ✦
                </span>
                <span>
                  {t('Booking confirms automatically after server verification.')}
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
