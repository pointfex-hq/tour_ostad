import type { Tour } from '@/lib/types';
import './trip-guide.css';
const notes: Record<string, string> = {
  'pkg-sajek':
    'Follow the ridgelines of Sajek with a local guide. Leave time between walks for the mist to clear. Cooler, drier months suit trail walks. Pack shoes with a good grip and a light layer.',
  'pkg-saint-martin':
    'Cross by ferry and explore the western shore on foot. Look for coral from the boat and watch the sunset over the island. Check seasonal sailing permissions before departure and bring sun protection.',
  'pkg-sylhet':
    'Walk the tea gardens and follow the bends of the river on this short break from Dhaka. The gardens are especially green during the rains. Bring a rain shell and walking shoes.',
};
function category(item: string) {
  if (/transport|transfer|ferry/i.test(item)) return 'Transport';
  if (/accommodation|guesthouse/i.test(item)) return 'Stay';
  if (/breakfast|dinner|lunch/i.test(item)) return 'Meals';
  return 'Activities & services';
}
export function TripGuide({ tour }: { tour: Tour }) {
  const trip = tour.departures[0];
  const categories = Array.from(new Set(tour.inclusions.map(category)));
  return (
    <section className="trip-guide">
      <h2>About this tour</h2>
      <p>{notes[tour.id] || tour.description}</p>
      <div className="trip-facts">
        <span>
          Meet at <b>{trip.meetingPoint}</b>
        </span>
        <span>
          Group size <b>Up to {trip.capacity}</b>
        </span>
        <span>
          Travel dates{' '}
          <b>
            {trip.date} – {trip.endDate}
          </b>
        </span>
      </div>
      <h2>Day by day</h2>
      {tour.itinerary.map((day, i) => (
        <details key={day.day} open={i === 0}>
          <summary>
            {day.day} · {day.title}
          </summary>
          <p>{day.body}</p>
          {i < tour.durationDays - 1 &&
            tour.inclusions
              .filter((item) => category(item) === 'Stay')
              .map((stay) => <p key={stay}>Overnight · {stay}</p>)}
          {i === 0 &&
            tour.inclusions
              .filter((item) => category(item) === 'Transport')
              .map((item) => <p key={item}>Travel · {item}</p>)}
          {tour.inclusions
            .filter((item) => category(item) === 'Meals')
            .map((item) => (
              <p key={item}>Package meals · {item}</p>
            ))}
          <small>
            {new Date(Date.parse(trip.date) + i * 86400000)
              .toISOString()
              .slice(0, 10)}{' '}
            · {tour.destination}
          </small>
        </details>
      ))}
      <div className="trip-costs">
        <section>
          <h3>What’s included</h3>
          {categories.map((group) => (
            <p key={group}>
              <strong>✓ {group}</strong>{' '}
              {tour.inclusions
                .filter((item) => category(item) === group)
                .join(', ')}
            </p>
          ))}
        </section>
        <section>
          <h3>What’s not included</h3>
          <p>Budget separately for these extras.</p>
          {tour.exclusions.map((item) => (
            <p key={item}>× {item}</p>
          ))}
        </section>
      </div>
    </section>
  );
}
