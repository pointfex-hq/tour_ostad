'use client';

import { FieldWork } from '@/components/live-field-work';
import { useState } from 'react';
import Link from 'next/link';
import { guests } from './roster';

export default function StaffManifestPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <FieldWork mode="manifest" /> : <DemoPage />;
}
function DemoPage() {
  const [checked, setChecked] = useState<string[]>(['Sifat Rahman']);
  return (
    <section className="page-shell staff-page">
      <div className="page-heading">
        <Link className="text-link" href="/staff">
          ← Back to field view
        </Link>
        <div className="eyebrow">Assigned manifest</div>
        <h1>Keep your group close.</h1>
        <p>
          Mark arrivals as the group moves through the day. Review each booking
          before marking arrival.
        </p>
      </div>
      <div className="panel">
        <div className="departure-row">
          <div>
            <b>Sajek, Slow and High</b>
            <br />
            <span>18 Dec 2026 · Meet-up: Dhanmondi</span>
          </div>
          <span className="status">
            {checked.length}/{guests.length} checked in
          </span>
        </div>
        {guests.map(([name, booking, type]) => {
          const isChecked = checked.includes(name);
          return (
            <div className="departure-row staff-guest-row" key={booking}>
              <div>
                <b>{name}</b>
                <br />
                <span>
                  {booking} · {type} · Booking confirmed
                </span>
              </div>
              <button
                type="button"
                className={isChecked ? 'soft-button' : 'primary-button'}
                onClick={() =>
                  setChecked((current) =>
                    isChecked
                      ? current.filter((item) => item !== name)
                      : [...current, name],
                  )
                }
              >
                {isChecked ? 'Checked in' : 'Mark arrived'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
