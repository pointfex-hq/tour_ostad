export type Currency = 'BDT';
export type Availability = 'available' | 'limited' | 'sold_out' | 'not_open';
export type Role = 'Admin' | 'TourManager' | 'Guide' | 'Staff' | 'Customer' | 'Guest';
export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed' | 'Rejected';
export type PaymentStatus = 'Pending' | 'PendingVerification' | 'Verified' | 'Rejected' | 'Failed' | 'Refunded';

export type Money = { amount: number; currency: Currency };
export type Media = { url: string; alt: string };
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
  departures: Departure[];
  itinerary: {
    day: string;
    title: string;
    body: string;
    slots?: { time: string; window: string; activity: string }[];
  }[];
  inclusions: string[];
  exclusions: string[];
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
