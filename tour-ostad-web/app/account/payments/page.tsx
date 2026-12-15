'use client';

import { useEffect, useMemo, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { AdminTable } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_USER_PAYMENTS,
  readStore,
  USER_STORE_KEYS,
  type UserPaymentItem,
} from '@/lib/user-store';

export default function UserPaymentsPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [payments, setPayments] = useState<UserPaymentItem[]>(
    DEFAULT_USER_PAYMENTS,
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Paid' | 'Refunded'>('All');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setPayments(readStore(USER_STORE_KEYS.payments, DEFAULT_USER_PAYMENTS));
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return payments.filter((item) => {
      if (filter !== 'All' && item.status !== filter) return false;
      if (!needle) return true;
      return [item.transactionId, item.bookingRef, item.tourTitle, item.channel]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [payments, query, filter]);

  const paidPayments = payments.filter((p) => p.status === 'Paid');
  const totalPaid = paidPayments.reduce((sum, p) => sum + p.amountBdt, 0);
  const totalRefunded = payments
    .filter((p) => p.status === 'Refunded')
    .reduce((sum, p) => sum + p.amountBdt, 0);
  const avgSpend = paidPayments.length
    ? Math.round(totalPaid / paidPayments.length)
    : 0;

  const activePayment = activeId
    ? payments.find((p) => p.id === activeId) ?? null
    : null;

  useEffect(() => {
    if (!activePayment) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [activePayment]);

  function downloadReceipt(pay: UserPaymentItem) {
    const lines = [
      'TOUR OSTAD — OFFICIAL SSLCOMMERZ RECEIPT',
      '========================================',
      `Transaction ID : ${pay.transactionId}`,
      `Booking Ref    : #${pay.bookingRef}`,
      `Tour Package   : ${pay.tourTitle}`,
      `Date           : ${pay.date}`,
      `Gateway        : ${pay.method} (${pay.channel})`,
      `Status         : ${pay.status}`,
      '----------------------------------------',
      `Adult Fare     : ${pay.breakdown.adultQty} x BDT ${pay.breakdown.adultRate.toLocaleString()}`,
      `Child Fare     : ${pay.breakdown.childQty} x BDT ${pay.breakdown.childRate.toLocaleString()}`,
      `Gateway Fee    : BDT ${pay.breakdown.gatewayFee}`,
      `TOTAL SETTLED  : BDT ${pay.amountBdt.toLocaleString()}`,
      '========================================',
      'Thank you for travelling with Tour Ostad!',
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TourOstad-Receipt-${pay.bookingRef}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(t('Receipt downloaded.'));
  }

  return (
    <UserShell
      eyebrow={t('SSLCommerz Billing & Receipts')}
      title={t('Payment history')}
      subtitle={t(
        'Complete record of all your SSLCommerz payments, verified transaction IDs, and downloadable trip invoices.',
      )}
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total paid')}</span>
            <span className="admin-kpi-icon tone-teal">৳</span>
          </div>
          <strong>৳ {formatNumber(totalPaid)}</strong>
          <small>{t('Verified via SSLCommerz')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Successful payments')}</span>
            <span className="admin-kpi-icon tone-mint">✓</span>
          </div>
          <strong>{localizeDigits(paidPayments.length)}</strong>
          <small>{t('Verified digital receipts')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Refunded')}</span>
            <span className="admin-kpi-icon tone-amber">↺</span>
          </div>
          <strong>৳ {formatNumber(totalRefunded)}</strong>
          <small>SSLCommerz</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Average per trip')}</span>
            <span className="admin-kpi-icon tone-sky">✦</span>
          </div>
          <strong>৳ {formatNumber(avgSpend)}</strong>
          <small>BDT</small>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search transaction ID, booking ref, or tour...')}
              aria-label={t('Payment history')}
            />
          </div>

          <div className="admin-filter-tabs">
            {(['All', 'Paid', 'Refunded'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={`admin-tab-btn${filter === tab ? ' is-active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {t(tab)}
              </button>
            ))}
          </div>
        </div>

        {toast && (
          <p className="admin-toast" role="status">
            ✓ {toast}
          </p>
        )}

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Transaction ID')}</th>
              <th>{t('Tour & Booking')}</th>
              <th>{t('Date')}</th>
              <th>{t('Channel')}</th>
              <th>{t('Amount')}</th>
              <th>{t('Status')}</th>
              <th>{t('Action')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((pay) => (
              <tr key={pay.id}>
                <td>
                  <b style={{ fontFamily: 'monospace' }}>{pay.transactionId}</b>
                </td>
                <td>
                  <b>{t(pay.tourTitle)}</b>
                  <small>#{pay.bookingRef}</small>
                </td>
                <td>{localizeDigits(pay.date)}</td>
                <td>{pay.channel}</td>
                <td>
                  <b>৳ {formatNumber(pay.amountBdt)}</b>
                </td>
                <td>
                  <span
                    className={`admin-badge ${pay.status === 'Paid' ? 'is-teal' : 'is-amber'}`}
                  >
                    {t(pay.status)}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setActiveId(pay.id)}
                  >
                    {t('View receipt')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

      {/* SSLCommerz Receipt Modal Popup */}
      {activePayment && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveId(null);
          }}
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-receipt-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {activePayment.method} ·{' '}
                  {t(activePayment.status)}
                </span>
                <h3 id="payment-receipt-title">
                  {t('Official SSLCommerz Receipt')}
                </h3>
                <p>
                  {activePayment.transactionId} · #{activePayment.bookingRef}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label={t('Close')}
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  {t('SSLCommerz payment & settlement')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Tour package')}</span>
                    <strong>{t(activePayment.tourTitle)}</strong>
                  </div>
                  <div>
                    <span>{t('Date')}</span>
                    <strong>{localizeDigits(activePayment.date)}</strong>
                  </div>
                  <div>
                    <span>{t('Transaction ID')}</span>
                    <strong>{activePayment.transactionId}</strong>
                  </div>
                  <div>
                    <span>{t('Channel')}</span>
                    <strong>{activePayment.channel}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  {t('Fare breakdown')}
                </div>
                <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      {t('Adult fare')} ({localizeDigits(activePayment.breakdown.adultQty)} × ৳{' '}
                      {formatNumber(activePayment.breakdown.adultRate)})
                    </span>
                    <strong>
                      ৳{' '}
                      {formatNumber(
                        activePayment.breakdown.adultQty *
                          activePayment.breakdown.adultRate,
                      )}
                    </strong>
                  </div>
                  {activePayment.breakdown.childQty > 0 && (
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between' }}
                    >
                      <span>
                        {t('Child fare')} ({localizeDigits(activePayment.breakdown.childQty)} × ৳{' '}
                        {formatNumber(activePayment.breakdown.childRate)})
                      </span>
                      <strong>
                        ৳{' '}
                        {formatNumber(
                          activePayment.breakdown.childQty *
                            activePayment.breakdown.childRate,
                        )}
                      </strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{t('Gateway fee')}</span>
                    <strong>{t('Free')}</strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      paddingTop: 10,
                      borderTop: '1px solid #d5e8e2',
                      fontSize: 16,
                    }}
                  >
                    <strong>{t('Total settled')}</strong>
                    <strong style={{ color: 'var(--admin-deep)' }}>
                      ৳ {formatNumber(activePayment.amountBdt)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="soft-button"
                onClick={() => downloadReceipt(activePayment)}
              >
                ↓ {t('Download receipt')}
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveId(null)}
              >
                {t('Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </UserShell>
  );
}
