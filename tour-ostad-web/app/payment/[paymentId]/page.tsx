'use client';

import Link from 'next/link';
import { useState } from 'react';
import { demoBooking } from '@/lib/mock-data';
import { api } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';

export default function PaymentStatusPage() {
  const { t, language } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [tranId, setTranId] = useState('');
  const [error, setError] = useState('');

  async function startSslCommerz() {
    setBusy(true);
    setError('');
    try {
      const result = await api.initPayment(demoBooking.id, 'Full');
      setTranId(result.tranId);
    } catch {
      setError('Could not start SSLCommerz checkout. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-shell">
      <div className="account-card">
        <div className="eyebrow">{t('Payment status')}</div>
        <h1>
          {tranId
            ? t('SSLCommerz checkout started.')
            : t('Complete payment with SSLCommerz.')}
        </h1>
        <p>
          {tranId
            ? language === 'bn'
              ? `পেমেন্ট প্রচেষ্টা ${tranId} প্রস্তুত। SSLCommerz Hosted Checkout-এ আপনার লেনদেন সম্পন্ন করুন।`
              : `Payment attempt ${tranId} is ready. Complete your transaction on SSLCommerz Hosted Checkout.`
            : t(
                'All Tour Ostad payments are processed securely through SSLCommerz Hosted Checkout.',
              )}
        </p>
        {!tranId && (
          <button
            type="button"
            className="primary-button full"
            onClick={startSslCommerz}
            disabled={busy}
          >
            {busy ? t('Starting secure checkout...') : t('Pay with SSLCommerz')}
          </button>
        )}
        {error && <p className="form-error">{t(error)}</p>}
        {tranId && (
          <>
            <span className="status">{t('SSLCommerz Pending')}</span>
            <p className="hero-copy">
              {t(
                'Card, mobile banking, and net banking details are entered only on SSLCommerz Hosted Checkout.',
              )}
            </p>
            <Link className="outline-button" href="/account">
              {t('Back to account')}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
