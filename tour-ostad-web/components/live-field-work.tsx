'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';
import './live-field-work.css';

type Person = { _id: string; name: string; type: string; arrivalStatus: string };
type Departure = {
  id: string;
  tourTitle: string;
  startDate: string;
  meetingPoint: string;
};
type Stop = { id: string; title: string };
const message = (error: unknown) => (error as ApiError)?.error?.message ?? 'Unable to contact the server.';

export function FieldWork({ mode }: { mode: 'manifest' | 'incidents' }) {
  const { t, localizeDigits } = useLanguage();
  const [list, setList] = useState<Departure[]>();
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Departure[]>('/staff/my-departures', { signal: controller.signal }).then(rows => {
      setList(rows); setSelected(rows[0]?.id ?? '');
    }).catch(err => { if (!controller.signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, []);
  const isManifest = mode === 'manifest';

  return (
    <section className="page-shell staff-page live-field-work">
      <header className="staff-top live-field-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" />
            {isManifest ? t('Live guest operations') : t('Field operations')}
          </span>
          <h1>{isManifest ? t('Departure manifest') : t('Report an incident')}</h1>
          <p>
            {isManifest
              ? t('Review the assigned guest list and record arrivals at each checkpoint.')
              : t('Send an incident report to the operations team for your assigned departure.')}
          </p>
        </div>
        {list?.length ? (
          <div className="live-field-hero-stat">
            <strong>{localizeDigits(list.length)}</strong>
            <span>{t(list.length === 1 ? 'Assigned departure' : 'Assigned departures')}</span>
          </div>
        ) : null}
      </header>

      {error && (
        <p className="live-field-message is-error" role="alert">
          {error}
        </p>
      )}

      {!list && !error ? (
        <div className="live-field-panel live-field-state">
          <span className="live-field-state-icon" aria-hidden="true">◷</span>
          <p role="status">{t('Loading assigned departures…')}</p>
        </div>
      ) : null}

      {list && !list.length ? (
        <div className="live-field-panel live-field-state">
          <span className="live-field-state-icon" aria-hidden="true">◇</span>
          <h2>{t('No assigned departures')}</h2>
          <p>{t('Ask an administrator to assign you to a departure before using this workspace.')}</p>
        </div>
      ) : null}

      {list?.length ? (
        <>
          <div className="live-field-panel live-field-departure">
            <label className="live-field-control" htmlFor="staff-departure">
              <span>{t('Tour departure')}</span>
              <select
                id="staff-departure"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
              >
                {list.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.tourTitle} · {row.startDate.slice(0, 10)} · {row.meetingPoint}
                  </option>
                ))}
              </select>
            </label>
            <div className="live-field-departure-meta">
              <span>{t('Meeting point')}</span>
              <strong>{list.find((row) => row.id === selected)?.meetingPoint ?? '—'}</strong>
            </div>
          </div>
          {isManifest ? (
            <RollCall key={selected} departure={selected} />
          ) : (
            <Incident key={selected} departure={selected} />
          )}
        </>
      ) : null}
    </section>
  );
}

function RollCall({ departure }: { departure: string }) {
  const { t, localizeDigits } = useLanguage();
  const [people, setPeople] = useState<Person[]>();
  const [stops, setStops] = useState<Stop[]>([]);
  const [stop, select] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/departures/${departure}`;
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([apiFetch<Person[]>(base + '/manifest', { signal: ctrl.signal }),
      apiFetch<{ checkpoints: Stop[] }>(base + '/checkpoints', { signal: ctrl.signal })]).then(([rows, feed]) => {
      setPeople(rows); setStops(feed.checkpoints); select(feed.checkpoints[0]?.id ?? '');
    }).catch(err => { if (!ctrl.signal.aborted) setStatus(message(err)); });
    return () => ctrl.abort();
  }, [base]);
  async function mark(person: Person, value: string) {
    setBusy(true);
    try {
      await apiFetch(base + '/attendance', { method: 'POST', idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({ checkpointId: stop, entries: [{ participantId: person._id, status: value }] }) });
      setPeople(rows => rows?.map(row => row._id === person._id ? { ...row, arrivalStatus: value } : row)); setStatus('Attendance saved.');
    } catch (err) { setStatus(message(err)); }
    finally { setBusy(false); }
  }
  const presentCount = people?.filter((person) => person.arrivalStatus === 'Present').length ?? 0;

  return (
    <section className="live-field-panel live-field-roll-call">
      <div className="live-field-panel-head">
        <div>
          <span className="staff-eyebrow">{t('Guest operations')}</span>
          <h2>{t('Traveller check-in')}</h2>
          <p>{t('Select the current checkpoint, then mark each traveller present or absent.')}</p>
        </div>
        {people ? (
          <span className="live-field-count">
            {localizeDigits(presentCount)} / {localizeDigits(people.length)} {t('present')}
          </span>
        ) : null}
      </div>

      {status ? (
        <p className={`live-field-message${status === 'Attendance saved.' ? ' is-success' : ' is-error'}`} role="status">
          {t(status)}
        </p>
      ) : null}

      {!people ? (
        <p className="live-field-inline-state" role="status">{t('Loading manifest…')}</p>
      ) : !people.length ? (
        <div className="live-field-inline-state">{t('No confirmed participants.')}</div>
      ) : (
        <>
          <label className="live-field-control live-field-checkpoint" htmlFor="staff-checkpoint">
            <span>{t('Checkpoint')}</span>
            <select id="staff-checkpoint" value={stop} onChange={(event) => select(event.target.value)}>
              {stops.map((item) => (
                <option value={item.id} key={item.id}>{item.title}</option>
              ))}
            </select>
          </label>
          {!stop ? (
            <p className="live-field-inline-state">{t('Add a departure checkpoint before taking attendance.')}</p>
          ) : null}
          <div className="live-field-list">
            {people.map((person) => (
              <article className="live-field-row" key={person._id}>
                <div className="live-field-avatar" aria-hidden="true">
                  {person.name.trim().charAt(0).toUpperCase()}
                </div>
                <div className="live-field-person">
                  <strong>{person.name}</strong>
                  <span>{t(person.type)} · {t(person.arrivalStatus)}</span>
                </div>
                <div className="live-field-actions">
                  {(['Present', 'Absent'] as const).map((value) => (
                    <button
                      className={`live-field-action${person.arrivalStatus === value ? ` is-${value.toLowerCase()}` : ''}`}
                      key={value}
                      type="button"
                      aria-pressed={person.arrivalStatus === value}
                      disabled={busy || !stop}
                      onClick={() => void mark(person, value)}
                    >
                      {t(value)}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Incident({ departure }: { departure: string }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = event.currentTarget;
    const { mediaId, ...fields } = Object.fromEntries(new FormData(form));
    try {
      const result = await apiFetch<{ id: string }>('/incidents', { method: 'POST',
        body: JSON.stringify({ ...fields, departureId: departure, mediaIds: mediaId ? [mediaId] : [] }) });
      setStatus(`Incident recorded: ${result.id}`); form.reset();
    } catch (err) { setStatus(message(err)); }
    finally { setBusy(false); }
  }
  return (
    <section className="live-field-panel live-field-incident-panel">
      <div className="live-field-panel-head">
        <div>
          <span className="staff-eyebrow">{t('Field operations')}</span>
          <h2>{t('Incident details')}</h2>
          <p>{t('Include the location and any immediate support needed so the team can respond.')}</p>
        </div>
      </div>
      <form className="live-field-form" onSubmit={submit}>
        <label className="live-field-control">
          <span>{t('Category')}</span>
          <input name="category" required maxLength={100} placeholder={t('e.g. Vehicle issue')} />
        </label>
        <label className="live-field-control">
          <span>{t('Severity')}</span>
          <select name="severity" defaultValue="Normal">
            <option value="Normal">{t('Normal')}</option>
            <option value="High">{t('High')}</option>
            <option value="Critical">{t('Critical')}</option>
          </select>
        </label>
        <label className="live-field-control is-full">
          <span>{t('Description')}</span>
          <textarea
            name="description"
            minLength={3}
            maxLength={5000}
            required
            rows={5}
            placeholder={t('Describe what happened, where it happened, and the current guest status.')}
          />
        </label>
        <label className="live-field-control is-full">
          <span>{t('Approved private image ID (optional)')}</span>
          <input
            name="mediaId"
            maxLength={120}
            placeholder={t('Enter an approved image ID, if available')}
          />
        </label>
        <div className="live-field-form-footer">
          <p className="live-field-form-note">{t('This report will be linked to your selected departure.')}</p>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? t('Submitting…') : t('Submit incident report')}
          </button>
        </div>
      </form>
      {status ? (
        <p className={`live-field-message${status.startsWith('Incident recorded:') ? ' is-success' : ' is-error'}`} role="status">
          {t(status)}
        </p>
      ) : null}
    </section>
  );
}
