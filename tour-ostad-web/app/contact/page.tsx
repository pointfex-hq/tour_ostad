'use client';
import './contact.css';
import { useState, type FormEvent } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch } from '@/lib/api-client';

export default function ContactPage() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [topic, setTopic] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (!topic) {
      setError(t('Choose a topic before sending your message.'));
      return;
    }

    const formData = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await apiFetch<{ id: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          topic,
          mobile: formData.get('mobile') || undefined,
          message: formData.get('message'),
        }),
        forceLive: true,
      });
      if (!result.id) throw new Error(t('The server did not confirm your message.'));
      setSent(true);
    } catch (requestError) {
      const message =
        typeof requestError === 'object'
        && requestError !== null
        && 'error' in requestError
        && typeof requestError.error === 'object'
        && requestError.error !== null
        && 'message' in requestError.error
        && typeof requestError.error.message === 'string'
          ? requestError.error.message
          : requestError instanceof Error
            ? requestError.message
            : t('We could not send your message. Please try again.');
      setError(t(message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-shell">
      <div className="page-heading">
        <div className="eyebrow">{t('We are listening')}</div>
        <h1>{t('Let us plan a good one.')}</h1>
        <p>
          {t(
            'Questions about a tour, a group trip, or just where to start? Tell us what is on your mind.',
          )}
        </p>
      </div>
      <div className="contact-layout">
        <form id="inquiry" className="account-card" onSubmit={submit}>
          <div className="form-grid contact-form-grid">
            <label className="form-field">
              <span>{t('Your name')}</span>
              <input name="name" required maxLength={120} placeholder={t('e.g. Sifat Rahman')} />
            </label>
            <label className="form-field">
              <span>{t('Email address')}</span>
              <input name="email" required type="email" maxLength={254} placeholder="you@example.com" />
            </label>
            <div className="form-field contact-topic-field">
              <span>{t('Topic')}</span>
              <StyledDropdown
                name="topic"
                label={t('Topic')}
                value={topic}
                placeholder={t('Choose a topic')}
                onChange={setTopic}
                options={[
                  'A tour question',
                  'Booking support',
                  'Custom tour',
                ]}
              />
            </div>
            <label className="form-field">
              <span>{t('Mobile number')}</span>
              <input name="mobile" type="tel" maxLength={30} placeholder="+880" />
            </label>
            <label className="form-field full">
              <span>{t('Your note')}</span>
              <textarea
                id="trip-note"
                name="message"
                required
                minLength={5}
                maxLength={2000}
                rows={5}
                placeholder={t('Tell us a little more...')}
              />
            </label>
          </div>
          {error && <p className="contact-feedback is-error" role="alert">{error}</p>}
          {sent ? (
            <p className="contact-feedback is-success" role="status">{t('Message sent - we will be in touch.')}</p>
          ) : (
            <button className="primary-button contact-submit-btn" type="submit" disabled={busy}>
              {busy ? t('Sending…') : t('Send message')}
            </button>
          )}
        </form>
        <aside className="contact-planner">
          <div className="contact-photos">
            {['sajek', 'sylhet', 'saint-martin'].map((place) => (
              <img
                key={place}
                src={'/assets/' + place + '-card.png'}
                alt={place.replace('-', ' ')}
              />
            ))}
          </div>
          <h2>{t('Create your custom tour plan')}</h2>
          <p>
            {t(
              'Tell us where you want to go, your travel dates and the size of your group.',
            )}
          </p>
          <a
            className="primary-button contact-planner-cta"
            href="/custom-tour"
          >
            {t('Plan custom tour')}
          </a>
        </aside>
      </div>
    </section>
  );
}
