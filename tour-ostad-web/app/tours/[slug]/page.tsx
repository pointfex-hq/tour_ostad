import { TripGallery } from '@/components/trip-gallery';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { BookingFlow } from '@/components/booking-flow';

export function generateStaticParams() {
  return tours.map((tour) => ({ slug: tour.slug }));
}
export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tour = tours.find((item) => item.slug === slug);
  if (!tour) notFound();
  const departure = tour.departures[0];
  return (
    <section className="page-shell">
      <Link className="text-link" href="/catalog">
        ← Back to tours
      </Link>
      <div className="detail-layout" style={{ marginTop: 20 }}>
        <TripGallery key={tour.id} tour={tour} />
        <div className="detail-copy">
          <span className="pill">{tour.tag}</span>
          <h1>{tour.title}</h1>
          <p>{tour.description}</p>
          <div className="pill-row">
            <span className="pill">{tour.destination}</span>
            <span className="pill">{tour.durationDays} days</span>
            <span className="pill">{tour.difficulty}</span>
          </div>
          <div className="detail-card">
            <span className="eyebrow">From</span>
            <div className="detail-price">
              ৳ {tour.startingPrice.amount.toLocaleString()}{' '}
              <small>per person</small>
            </div>
            <p>
              Next departure: {departure.date} · {departure.seatsLeft} seats
              left
            </p>
          </div>
          <div className="trip-links">
            <a className="primary-button" href="#booking">
              Book This Tour
            </a>
            <Link
              className="outline-button"
              href={
                '/custom-tour?destination=' +
                encodeURIComponent(tour.destination)
              }
            >
              Create Custom Tour Plan
            </Link>
          </div>
          <h3>Highlights</h3>
          <p>{tour.itinerary.map((day) => day.title).join(' · ')}</p>
        </div>
      </div>
      <div className="section-heading" style={{ marginTop: 70 }}>
        <div>
          <div className="eyebrow">The rhythm of the trip</div>
          <h2>Days well spent</h2>
        </div>
      </div>
      <div className="itinerary">
        {tour.itinerary.map((day) => (
          <div className="day" key={day.day}>
            <div className="day-num">{day.day}</div>
            <div>
              <h3>{day.title}</h3>
              <p>{day.body}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="detail-layout" style={{ marginTop: 40 }}>
        <div className="panel">
          <h3>Included</h3>
          {tour.inclusions.map((item) => (
            <p key={item}>✓ {item}</p>
          ))}
        </div>
        <div className="panel">
          <h3>Not included</h3>
          {tour.exclusions.map((item) => (
            <p key={item}>- {item}</p>
          ))}
        </div>
      </div>
      <div id="booking">
        <BookingFlow tour={tour} />
      </div>
    </section>
  );
}
