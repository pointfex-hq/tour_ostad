'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { AdminShell } from './admin-shell';

type Draft = {
  id: string;
  title: string;
  destination: string;
  status: string;
  departureId?: string;
};

export function LivePackageManager() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [message, setMessage] = useState('Loading packages…');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Draft[]>('/admin/packages', { signal: controller.signal })
      .then((rows) => {
        setDrafts(rows);
        setMessage('');
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setMessage(err.error?.message ?? 'Could not load packages.');
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('create') !== '1') {
      return;
    }
    setShowForm(true);
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname,
    );
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowForm(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [showForm]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (name: string) => String(values.get(name) ?? '').trim();
    setBusy(true);
    try {
      const result = await apiFetch<Draft>('/admin/packages', {
        method: 'POST',
        body: JSON.stringify({
          title: field('title'),
          slug: field('slug'),
          destination: field('destination'),
          description: field('description'),
          difficulty: field('difficulty'),
          startingPrice: Number(field('startingPrice')),
          durationDays: Number(field('durationDays')),
          coverMediaId: field('cover') || null,
          galleryMediaIds: field('gallery')
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean),
          departure: {
            startDate: field('departureDate'),
            endDate: field('endDate'),
            meetingPoint: field('meetingPoint'),
            capacity: Number(field('capacity')),
            prices: {
              adult: Number(field('adultPrice')),
              child: Number(field('childPrice')),
              infant: Number(field('infantPrice')),
            },
          },
        }),
      });
      setDrafts((old) => [result, ...old]);
      form.reset();
      setMessage(`Draft saved; departure ${result.departureId}.`);
      setShowForm(false);
    } catch (err) {
      setMessage(
        (err as ApiError)?.error?.message ?? 'Could not save package.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title="Tours and departures"
      subtitle="Manage packages and departure capacity."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={() => setShowForm(true)}
        >
          + Add package / tour
        </button>
      }
    >
      <div className="admin-toolbar">
        <span className="admin-badge is-teal">{drafts.length} packages</span>
        <button
          type="button"
          className="primary-button"
          onClick={() => setShowForm(true)}
        >
          + Add package / tour
        </button>
      </div>

      <p role="status">{message}</p>
      <ul>
        {drafts.map((row) => (
          <li key={row.id}>
            {row.title} · {row.destination} · {row.status}
          </li>
        ))}
      </ul>

      {showForm && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <div
            className="admin-modal is-wide tour-studio-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-tour-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <h3 id="live-tour-modal-title">
                  Create a tour package and departure
                </h3>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close tour package form"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form
              className="admin-modal-body live-tour-modal-form"
              onSubmit={submit}
            >
              <div className="admin-form-grid">
                {[
                  ['title', 'Title'],
                  ['slug', 'URL slug'],
                  ['destination', 'Destination'],
                  ['meetingPoint', 'Meeting point'],
                ].map(([name, label]) => (
                  <label className="admin-field" key={name}>
                    <span>{label}</span>
                    <input
                      name={name}
                      required
                      autoFocus={name === 'title'}
                    />
                  </label>
                ))}
                <label className="admin-field is-full">
                  <span>Description</span>
                  <textarea name="description" minLength={20} required />
                </label>
                <label className="admin-field">
                  <span>Difficulty</span>
                  <select name="difficulty">
                    <option>easy</option>
                    <option>moderate</option>
                    <option>challenging</option>
                  </select>
                </label>
                {[
                  ['durationDays', 'Duration (days)', 1],
                  ['capacity', 'Seat capacity', 1],
                  ['startingPrice', 'Starting price (BDT)', 0],
                  ['adultPrice', 'Adult price', 0],
                  ['childPrice', 'Child price', 0],
                  ['infantPrice', 'Infant price', 0],
                ].map(([name, label, min]) => (
                  <label className="admin-field" key={name}>
                    <span>{label}</span>
                    <input
                      name={String(name)}
                      type="number"
                      min={min}
                      step={1}
                      required
                    />
                  </label>
                ))}
                <label className="admin-field">
                  <span>Start date</span>
                  <input name="departureDate" type="date" required />
                </label>
                <label className="admin-field">
                  <span>End date</span>
                  <input name="endDate" type="date" required />
                </label>
                <label className="admin-field">
                  <span>Approved cover media ID</span>
                  <input name="cover" />
                </label>
                <label className="admin-field">
                  <span>Approved gallery media IDs (comma separated)</span>
                  <input name="gallery" />
                </label>
              </div>
              <div className="admin-modal-footer">
                <button type="submit" className="primary-button" disabled={busy}>
                  {busy ? 'Saving…' : 'Save package draft'}
                </button>
                <button
                  type="button"
                  className="soft-button"
                  onClick={() => setShowForm(false)}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
