export type PublishReadiness = {
  title?: string;
  description?: string;
  startingPrice?: number;
  itineraryDays: number;
  approvedDepartures: number;
  priceTiers: number;
};

export function packagePublishBlockers(readiness: PublishReadiness): string[] {
  const blockers: string[] = [];
  if (!readiness.title?.trim()) blockers.push('title');
  if (!readiness.description?.trim()) blockers.push('description');
  if (readiness.startingPrice === undefined || readiness.startingPrice < 0) blockers.push('startingPrice');
  if (readiness.itineraryDays < 1) blockers.push('itinerary');
  if (readiness.approvedDepartures < 1) blockers.push('departure');
  if (readiness.priceTiers < 3) blockers.push('priceTiers');
  return blockers;
}
