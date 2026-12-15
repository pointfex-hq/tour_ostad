import { notFound } from 'next/navigation';
import { tours } from '@/lib/mock-data';
import { TourDetailView } from './tour-detail-view';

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
  return <TourDetailView tour={tour} />;
}
