import { DEFAULT_USER_PROFILE, type UserBookingItem, type UserPaymentItem, type UserProfile, type UserTourHistoryItem } from './user-store';
import type { PublicCatalogPackage } from './types';
import type { AdminTourPackage } from './admin-store';

export type AccountProfileRecord = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  preferredLanguage?: 'en' | 'bn';
  avatarUrl?: string | null;
  city?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  nidMasked?: string | null;
  emergencyName?: string | null;
  emergencyRelation?: string | null;
  emergencyPhone?: string | null;
  dietaryPreference?: string | null;
  seatPreference?: string | null;
  medicalNotes?: string | null;
  emailReceipts?: boolean;
  tripReminders?: boolean;
  promoUpdates?: boolean;
  createdAt?: string | Date;
  passwordChangedAt?: string | Date | null;
};

export type AccountBookingRecord = {
  id: string;
  reference: string;
  tourSlug: string;
  tourTitle: string;
  destination: string;
  coverImage: string | null;
  departureDate: string | null;
  endDate: string | null;
  durationDays: number | null;
  meetingPoint: string;
  adults: number;
  children: number;
  infants: number;
  totalBdt: number;
  status: string;
  transactionId: string | null;
  paymentChannel: string | null;
  paymentStatus: string | null;
  roomAssignment: string | null;
  bookedAt: string;
};

export type AccountPaymentRecord = {
  id: string;
  transactionId: string;
  bookingRef: string;
  tourTitle: string;
  date: string;
  amountBdt: number;
  channel: string;
  method: string;
  status: string;
};

function dateLabel(value: string | Date | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? fallback
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function mapAccountProfile(
  account: AccountProfileRecord,
  previous: UserProfile = DEFAULT_USER_PROFILE,
): UserProfile {
  return {
    ...previous,
    fullName: account.name,
    email: account.email,
    mobile: account.mobile,
    city: account.city ?? '',
    dateOfBirth: account.dateOfBirth ?? '',
    bloodGroup: account.bloodGroup ?? '',
    nidMasked: account.nidMasked ?? '',
    emergencyName: account.emergencyName ?? '',
    emergencyRelation: account.emergencyRelation ?? '',
    emergencyPhone: account.emergencyPhone ?? '',
    dietaryPreference: account.dietaryPreference ?? '',
    seatPreference: account.seatPreference ?? '',
    medicalNotes: account.medicalNotes ?? '',
    avatarUrl: account.avatarUrl ?? '',
    emailReceipts: account.emailReceipts ?? true,
    tripReminders: account.tripReminders ?? true,
    promoUpdates: account.promoUpdates ?? false,
    passwordLastChanged: dateLabel(account.passwordChangedAt, ''),
    memberSince: dateLabel(account.createdAt, previous.memberSince),
    memberTier: 'Traveller',
  };
}

export function mapAccountBooking(booking: AccountBookingRecord): UserBookingItem {
  return {
    id: booking.id,
    reference: booking.reference,
    tourSlug: booking.tourSlug,
    tourTitle: booking.tourTitle,
    destination: booking.destination,
    coverImage: booking.coverImage ?? '/assets/hero-bangladesh.png',
    departureDate: booking.departureDate?.slice(0, 10) ?? '—',
    endDate: booking.endDate?.slice(0, 10) ?? '—',
    durationDays: booking.durationDays ?? 0,
    meetingPoint: booking.meetingPoint || '—',
    adults: booking.adults,
    children: booking.children,
    infants: booking.infants,
    totalBdt: booking.totalBdt,
    status: booking.status as UserBookingItem['status'],
    paymentStatus: booking.paymentStatus,
    sslTransactionId: booking.transactionId ?? '—',
    sslChannel: booking.paymentChannel
      ? `${booking.paymentChannel} · ${booking.paymentStatus ?? 'Pending'}`
      : booking.paymentStatus ?? 'No payment record',
    roomAssignment: booking.roomAssignment ?? 'Not assigned',
    leadGuide: 'Not assigned',
    guidePhone: '',
    bookedAt: booking.bookedAt,
    notes: '',
  };
}

export function mapAccountPayment(payment: AccountPaymentRecord): UserPaymentItem {
  return {
    id: payment.id,
    transactionId: payment.transactionId,
    bookingRef: payment.bookingRef,
    tourTitle: payment.tourTitle,
    date: payment.date,
    amountBdt: payment.amountBdt,
    method: payment.method as UserPaymentItem['method'],
    channel: payment.channel,
    status: payment.status === 'Verified'
      ? 'Paid'
      : payment.status === 'Refunded'
        ? 'Refunded'
        : payment.status as UserPaymentItem['status'],
  };
}

export function mapCompletedBookingToHistory(
  booking: AccountBookingRecord,
): UserTourHistoryItem | null {
  if (booking.status !== 'Completed') return null;
  const groupSize = booking.adults + booking.children + booking.infants;
  return {
    id: booking.id,
    tourTitle: booking.tourTitle,
    tourSlug: booking.tourSlug,
    destination: booking.destination,
    coverImage: booking.coverImage ?? '/assets/hero-bangladesh.png',
    departureDate: booking.departureDate?.slice(0, 10) ?? '',
    endDate: booking.endDate?.slice(0, 10) ?? '',
    durationDays: booking.durationDays ?? 0,
    coTravellers: `${groupSize} travellers`,
    leadGuide: '—',
    groupSize,
    totalPaidBdt: booking.totalBdt,
    rating: 0,
    review: '',
    highlights: [],
    badge: 'Completed',
  };
}

export function mapPublicPackageToAccountTour(
  tour: PublicCatalogPackage,
): AdminTourPackage {
  return {
    id: tour.id,
    slug: tour.slug,
    title: tour.title,
    destination: tour.destination,
    durationDays: tour.durationDays,
    difficulty: tour.difficulty,
    tag: tour.tag,
    description: tour.shortDescription,
    startingPrice: tour.startingPrice.amount,
    adultPrice: tour.startingPrice.amount,
    childPrice: tour.startingPrice.amount,
    infantPrice: 0,
    coverImage: tour.coverImage.url ?? '/assets/hero-bangladesh.png',
    galleryImages: [],
    departureId: '',
    departureDate: tour.nextDeparture?.slice(0, 10) ?? '',
    endDate: '',
    meetingPoint: '',
    capacity: 0,
    seatsLeft: tour.availability.seatsLeft,
    status: 'Published',
    inclusions: [],
    exclusions: [],
    itinerary: [],
  };
}

export const USER_PROFILE_SYNC_EVENT = 'tour-ostad:user-profile-sync';

export function notifyUserProfileChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(USER_PROFILE_SYNC_EVENT));
  }
}
