export type Currency = 'BDT';
export type Availability = 'available' | 'limited' | 'sold_out' | 'not_open';
export type Role = 'Admin' | 'TourManager' | 'Guide' | 'Staff' | 'Customer' | 'Guest';
export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed' | 'Rejected';
export type PaymentStatus = 'Pending' | 'PendingVerification' | 'Verified' | 'Rejected' | 'Failed' | 'Refunded';

export type Money = { amount: number; currency: Currency };
export type MediaAttribution = {
  photographerName: string;
  photographerUrl: string;
  sourceUrl: string;
};
export type Media = { url: string; alt: string; attribution?: MediaAttribution };
export type PriceTiers = { adult: number; child: number; infant: number };

export type Departure = {
  id: string;
  date: string;
  endDate: string;
  meetingPoint: string;
  capacity: number;
  seatsLeft: number;
  availability: Availability;
  prices: PriceTiers;
};

export type Tour = {
  id: string;
  slug: string;
  title: string;
  destination: string;
  durationDays: number;
  difficulty: 'easy' | 'moderate' | 'challenging';
  tag: string;
  description: string;
  startingPrice: Money;
  coverImage: Media;
  gallery?: Media[];
  departures: Departure[];
  itinerary: {
    day: string;
    title: string;
    body: string;
    location?: string;
    slots?: { time: string; window: string; activity: string }[];
  }[];
  inclusions: string[];
  exclusions: string[];
};

export type TourCardData = Pick<
  Tour,
  | 'id'
  | 'slug'
  | 'title'
  | 'destination'
  | 'durationDays'
  | 'difficulty'
  | 'tag'
  | 'description'
  | 'startingPrice'
  | 'coverImage'
> & {
  nextDeparture: string | null;
  availability: Availability;
  seatsLeft: number;
};

export type PublicCatalogPackage = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  destination: string;
  durationDays: number;
  difficulty: Tour['difficulty'];
  startingPrice: Money;
  nextDeparture: string | null;
  availability: { status: Availability; seatsLeft: number };
  coverImage: { url: string | null; alt: string; attribution?: MediaAttribution };
  tag: string;
};

export type PublicMedia = {
  id: string;
  url: string | null;
  alt: string;
  type: string;
  attribution?: MediaAttribution;
};

export type PublicPackageDetail = {
  id: string;
  slug: string;
  title: string;
  description: string;
  destination: string;
  durationDays: number;
  difficulty: Tour['difficulty'];
  tag: string;
  startingPrice: Money;
  coverImage: PublicMedia | null;
  gallery: PublicMedia[];
  itinerary: Array<{
    id: string;
    dayNumber: number;
    title: string;
    body: string;
    location: string | null;
    media: PublicMedia[];
    slots: Array<{ time: string; window: string; activity: string }>;
  }>;
  inclusions: string[];
  exclusions: string[];
  departures: Array<{
    id: string;
    startDate: string;
    endDate: string;
    meetingPoint: string;
    capacity: number;
    prices: PriceTiers | null;
    availability: { status: Availability; seatsLeft: number };
  }>;
};

export type User = { id: string; name: string; email: string; mobile: string; role: Role };
export type Booking = {
  id: string;
  reference: string;
  tour: Tour;
  departure: Departure;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  participants: { adult: number; child: number; infant: number };
  total: Money;
  holdExpiresAt?: string;
};
