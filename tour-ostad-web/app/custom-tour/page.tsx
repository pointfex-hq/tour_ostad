'use client';
import { useState, useEffect, type FormEvent } from 'react';
import { plan, days, planFields } from '@/lib/custom-plan';
import './planner.css';
export default function Planner() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [receipt, setReceipt] = useState(''),
    [duration, setDuration] = useState(0);
  const [destination, setDestination] = useState('');
  useEffect(
    () =>
      setDestination(
        new URLSearchParams(location.search).get('destination') || '',
      ),
    [],
  );
  function choice(
    key: 'group' | 'basis' | 'type' | 'stay' | 'transport',
    label: string,
  ) {
    const fields = planFields[key];
    return (
      <label>
        {label}
        <select name={key}>
          {fields.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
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
      if (!response.ok || !body.data?.id) throw Error();
      setReceipt(body.data.id);
    } catch {
      setMessage('Could not save your request. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-shell planner">
      <div className="page-heading">
        <div className="eyebrow">Made for your group</div>
        <h1>Plan a custom tour</h1>
        <p>Share your dates and budget. Fields marked * are required.</p>
      </div>
      {receipt ? (
        <p role="status">Request received. Your reference is {receipt}.</p>
      ) : (
        <form onSubmit={submit}>
          <fieldset>
            <legend>Contact details</legend>
            <label>
              Full name *<input name="name" required minLength={2} />
            </label>
            <label>
              Email *<input type="email" name="email" required />
            </label>
            {['mobile', 'whatsapp'].map((key) => (
              <label key={key}>
                {key === 'mobile' ? 'Mobile number *' : 'WhatsApp'}
                <input
                  type="tel"
                  name={key}
                  required={key === 'mobile'}
                  placeholder="+880"
                />
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Destination & dates</legend>
            <label>
              Preferred destination *
              <input
                required
                name="destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </label>
            <label>
              Other destinations
              <input name="additional" />
            </label>
            {choice('type', 'Trip style')}
            {['start', 'end'].map((key) => (
              <label key={key}>
                {key === 'start' ? 'Start' : 'End'} date *
                <input
                  type="date"
                  required
                  name={key}
                  onChange={(e) => {
                    const form = new FormData(e.target.form!);
                    setDuration(
                      days(String(form.get('start')), String(form.get('end'))),
                    );
                  }}
                />
              </label>
            ))}
            <label>
              <span>
                <input type="checkbox" name="flexible" /> Flexible dates
              </span>
              {duration > 0 && <output>{duration} days</output>}
            </label>
          </fieldset>
          <fieldset>
            <legend>Travellers & budget</legend>
            {['adults', 'children', 'infants'].map((name) => (
              <label key={name}>
                {name === 'adults'
                  ? 'Adults *'
                  : name === 'children'
                    ? 'Children'
                    : 'Infants'}
                <input
                  name={name}
                  type="number"
                  defaultValue={name === 'adults' ? 1 : 0}
                  min={name === 'adults' ? 1 : 0}
                  required={name === 'adults'}
                />
              </label>
            ))}
            {choice('group', 'Group type')}
            <label>
              Estimated budget (BDT) *
              <input required type="number" name="budget" min="1" />
            </label>
            {choice('basis', 'Budget applies to')}
            {choice('stay', 'Accommodation')}
            {choice('transport', 'Transport')}
          </fieldset>
          <fieldset>
            <legend>Personal preferences</legend>
            {Object.entries({
              activities: 'Activities',
              food: 'Food preferences',
              requirements: 'Special requirements',
              notes: 'Travel notes',
            }).map(([name, label]) => (
              <label key={name}>
                {label}
                <textarea name={name} maxLength={1000} />
              </label>
            ))}
          </fieldset>
          {message && <p role="alert">{message}</p>}
          <button className="primary-button" disabled={busy}>
            {busy ? 'Sending…' : 'Submit Custom Tour Request'}
          </button>
        </form>
      )}
    </section>
  );
}
