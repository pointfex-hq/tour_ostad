'use client';
import './contact.css';
import { FormEvent, useState } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
export default function ContactPage() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [topic, setTopic] = useState('Choose a topic');
  function submit(e: FormEvent) {
    e.preventDefault();
    setSent(true);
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
              <input required placeholder={t('e.g. Sifat Rahman')} />
            </label>
            <label className="form-field">
              <span>{t('Email address')}</span>
              <input required type="email" placeholder="you@example.com" />
            </label>
            <div className="form-field contact-topic-field">
              <span>{t('Topic')}</span>
              <StyledDropdown
                name="topic"
                label={t('Topic')}
                value={topic}
                onChange={setTopic}
                options={[
                  'Choose a topic',
                  'A tour question',
                  'Booking support',
                  'Custom tour',
                ]}
              />
            </div>
            <label className="form-field">
              <span>{t('Mobile number')}</span>
              <input placeholder="+880" />
            </label>
            <label className="form-field full">
              <span>{t('Your note')}</span>
              <textarea
                id="trip-note"
                required
                rows={5}
                placeholder={t('Tell us a little more...')}
              />
            </label>
          </div>
          {sent ? (
            <p className="status">{t('Message sent - we will be in touch.')}</p>
          ) : (
            <button className="primary-button contact-submit-btn" type="submit">
              {t('Send message')}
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
