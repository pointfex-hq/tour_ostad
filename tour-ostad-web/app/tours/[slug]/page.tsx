import { TourDetailLoader } from './tour-detail-loader';

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <TourDetailLoader slug={slug} />;
}
