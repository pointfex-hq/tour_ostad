'use client';

import { useParams, notFound } from 'next/navigation';
import { StaffItineraryView } from '../itinerary-view';
import { StaffNotificationsView } from '../notifications-view';
import { StaffProfileSettingsView } from '../profile-settings-view';

export default function FieldSection() {
  const { section } = useParams();

  if (section === 'itinerary') return <StaffItineraryView />;
  if (section === 'notifications') return <StaffNotificationsView />;
  if (section === 'profile' || section === 'settings')
    return <StaffProfileSettingsView />;

  return notFound();
}
