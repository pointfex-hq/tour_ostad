import {
  compressImageFile,
  getInitials,
  readStore,
  STORE_EVENT,
  writeStore,
} from './admin-store';

export { compressImageFile, getInitials, readStore, STORE_EVENT, writeStore };

export type UserProfile = {
  fullName: string;
  email: string;
  mobile: string;
  city: string;
  dateOfBirth: string;
  bloodGroup: string;
  nidMasked: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  dietaryPreference: string;
  seatPreference: string;
  medicalNotes: string;
  avatarUrl: string;
  emailReceipts: boolean;
  tripReminders: boolean;
  promoUpdates: boolean;
  twoFactorEnabled: boolean;
  passwordLastChanged: string;
  memberSince: string;
  memberTier: string;
};

export type UserBookingItem = {
  id: string;
  reference: string;
  tourSlug: string;
  tourTitle: string;
  destination: string;
  coverImage: string;
  departureDate: string;
  endDate: string;
  durationDays: number;
  meetingPoint: string;
  adults: number;
  children: number;
  infants: number;
  totalBdt: number;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rejected' | 'Pending SSLCommerz';
  paymentStatus?: string | null;
  sslTransactionId: string;
  sslChannel: string;
  roomAssignment: string;
  leadGuide: string;
  guidePhone: string;
  bookedAt: string;
  notes: string;
};

export type UserPaymentItem = {
  id: string;
  transactionId: string;
  bookingRef: string;
  tourTitle: string;
  date: string;
  amountBdt: number;
  method: 'SSLCommerz' | 'Manual' | 'Offline' | 'Card' | 'bKash' | 'Nagad' | 'Rocket' | 'Cash' | 'Bank';
  channel: string;
  status: 'Paid' | 'Pending' | 'Refunded' | 'Verified' | 'PendingVerification' | 'Rejected' | 'Failed';
  breakdown?: {
    adultQty: number;
    adultRate: number;
    childQty: number;
    childRate: number;
    gatewayFee: number;
  };
};

export type UserTourHistoryItem = {
  id: string;
  tourTitle: string;
  tourSlug: string;
  destination: string;
  coverImage: string;
  departureDate: string;
  endDate: string;
  durationDays: number;
  coTravellers: string;
  leadGuide: string;
  groupSize: number;
  totalPaidBdt: number;
  rating: number;
  review: string;
  highlights: string[];
  badge: string;
};

export const USER_STORE_KEYS = {
  session: 'tour-ostad-user-session-v1',
  profile: 'tour-ostad-user-profile-v1',
  bookings: 'tour-ostad-user-bookings-v1',
  payments: 'tour-ostad-user-payments-v1',
  history: 'tour-ostad-user-history-v1',
  saved: 'tour-ostad-user-saved-v1',
} as const;

export const DEFAULT_USER_PROFILE: UserProfile = {
  fullName: 'Sifat Rahman',
  email: 'sifat.rahman@example.com',
  mobile: '+880 1712-345678',
  city: 'Dhanmondi, Dhaka',
  dateOfBirth: '1996-05-14',
  bloodGroup: 'O+',
  nidMasked: 'NID •••• 4821',
  emergencyName: 'Farhana Rahman',
  emergencyRelation: 'Spouse',
  emergencyPhone: '+880 1711-889922',
  dietaryPreference: 'Halal — prefers less spicy hill meals',
  seatPreference: 'Window seat',
  medicalNotes: 'None reported',
  avatarUrl: '',
  emailReceipts: true,
  tripReminders: true,
  promoUpdates: false,
  twoFactorEnabled: false,
  passwordLastChanged: '02 Dec 2026',
  memberSince: 'March 2025',
  memberTier: 'Explorer Gold',
};

export const DEFAULT_USER_BOOKINGS: UserBookingItem[] = [
  {
    id: 'ubkg-1',
    reference: 'TO-2618',
    tourSlug: 'sajek-slow-high',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    coverImage: '/assets/sajek-card.png',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    durationDays: 3,
    meetingPoint: 'Dhanmondi, Dhaka',
    adults: 2,
    children: 1,
    infants: 0,
    totalBdt: 24700,
    status: 'Confirmed',
    sslTransactionId: 'SSLCZ-2618-88412',
    sslChannel: 'bKash via SSLCommerz',
    roomAssignment: 'Ruilui Ridge Cottage #02',
    leadGuide: 'Rafi Ahmed',
    guidePhone: '+880 1711-223344',
    bookedAt: '08 Dec 2026 · 14:22',
    notes: 'Window seat requested for morning hill climb.',
  },
  {
    id: 'ubkg-2',
    reference: 'TO-2625',
    tourSlug: 'sylhet-tea-trails',
    tourTitle: 'Sylhet Tea Trails',
    destination: 'Sylhet',
    coverImage: '/assets/sylhet-card.png',
    departureDate: '2026-12-24',
    endDate: '2026-12-25',
    durationDays: 2,
    meetingPoint: 'Kamalapur, Dhaka',
    adults: 2,
    children: 0,
    infants: 0,
    totalBdt: 13400,
    status: 'Pending SSLCommerz',
    sslTransactionId: 'SSLCZ-2625-91204',
    sslChannel: 'Awaiting SSLCommerz payment',
    roomAssignment: 'Tea Terrace Villa #05',
    leadGuide: 'Tanvir Hasan',
    guidePhone: '+880 1913-552211',
    bookedAt: '14 Dec 2026 · 10:15',
    notes: 'Seat hold active — complete SSLCommerz checkout to lock cottage.',
  },
];

export const DEFAULT_USER_PAYMENTS: UserPaymentItem[] = [
  {
    id: 'pay-1',
    transactionId: 'SSLCZ-2618-88412',
    bookingRef: 'TO-2618',
    tourTitle: 'Sajek, Slow & High',
    date: '08 Dec 2026 · 14:24',
    amountBdt: 24700,
    method: 'SSLCommerz',
    channel: 'bKash via SSLCommerz',
    status: 'Paid',
    breakdown: {
      adultQty: 2,
      adultRate: 8900,
      childQty: 1,
      childRate: 6900,
      gatewayFee: 0,
    },
  },
  {
    id: 'pay-2',
    transactionId: 'SSLCZ-2409-64120',
    bookingRef: 'TO-2409',
    tourTitle: 'Tanguar Haor Monsoon Houseboat',
    date: '19 Sep 2026 · 11:10',
    amountBdt: 19000,
    method: 'SSLCommerz',
    channel: 'Visa Card via SSLCommerz',
    status: 'Paid',
    breakdown: {
      adultQty: 2,
      adultRate: 9500,
      childQty: 0,
      childRate: 0,
      gatewayFee: 0,
    },
  },
  {
    id: 'pay-3',
    transactionId: 'SSLCZ-2188-40219',
    bookingRef: 'TO-2188',
    tourTitle: 'Saint Martin Blue',
    date: '12 Feb 2026 · 18:45',
    amountBdt: 23800,
    method: 'SSLCommerz',
    channel: 'Mastercard via SSLCommerz',
    status: 'Paid',
    breakdown: {
      adultQty: 2,
      adultRate: 11900,
      childQty: 0,
      childRate: 0,
      gatewayFee: 0,
    },
  },
  {
    id: 'pay-4',
    transactionId: 'SSLCZ-1904-11805',
    bookingRef: 'TO-1904',
    tourTitle: 'Bandarban Cloud Ridge Special',
    date: '20 Aug 2025 · 09:30',
    amountBdt: 16400,
    method: 'SSLCommerz',
    channel: 'SSLCommerz Auto-Refund',
    status: 'Refunded',
    breakdown: {
      adultQty: 2,
      adultRate: 8200,
      childQty: 0,
      childRate: 0,
      gatewayFee: 0,
    },
  },
];

export const DEFAULT_USER_HISTORY: UserTourHistoryItem[] = [
  {
    id: 'uhist-1',
    tourTitle: 'Tanguar Haor Monsoon Houseboat',
    tourSlug: 'sylhet-tea-trails',
    destination: 'Sunamganj',
    coverImage: '/assets/hero-bangladesh.png',
    departureDate: '2026-09-25',
    endDate: '2026-09-27',
    durationDays: 3,
    coTravellers: '2 Adults (with Farhana Rahman)',
    leadGuide: 'Rafi Ahmed',
    groupSize: 14,
    totalPaidBdt: 19000,
    rating: 5,
    review:
      'Unforgettable wooden houseboat nights under the stars. Rafi kept the pace calm and effortless.',
    highlights: [
      'Watchtower kayaking at sunrise',
      'Niladri Lake golden hour walk',
      'Fresh haor fish dinner on deck',
    ],
    badge: 'Completed · Monsoon 2026',
  },
  {
    id: 'uhist-2',
    tourTitle: 'Saint Martin Blue',
    tourSlug: 'saint-martin-blue',
    destination: 'Saint Martin',
    coverImage: '/assets/saint-martin-card.png',
    departureDate: '2026-02-20',
    endDate: '2026-02-22',
    durationDays: 3,
    coTravellers: '2 Adults',
    leadGuide: 'Mina Akter',
    groupSize: 18,
    totalPaidBdt: 23800,
    rating: 5,
    review:
      'Crystal clear water at Chera Dwip and the quietest western beach cottages. Best small-group vibe!',
    highlights: [
      'Private boat trip to Chera Dwip coral reefs',
      'Beachside seafood BBQ evening',
      'Smooth Teknaf ferry boarding',
    ],
    badge: 'Completed · Winter 2026',
  },
  {
    id: 'uhist-3',
    tourTitle: 'Sylhet Rain & Tea Estate Trail',
    tourSlug: 'sylhet-tea-trails',
    destination: 'Sylhet',
    coverImage: '/assets/sylhet-card.png',
    departureDate: '2025-10-10',
    endDate: '2025-10-11',
    durationDays: 2,
    coTravellers: '2 Adults, 1 Child',
    leadGuide: 'Tanvir Hasan',
    groupSize: 11,
    totalPaidBdt: 18600,
    rating: 4,
    review:
      'Misty tea garden mornings and a super kid-friendly boat ride. Loved the seven-layer tea stop.',
    highlights: [
      'Guided walk through Malini Chora tea terraces',
      'Calm river morning cruise',
      'Warm boutique guesthouse hospitality',
    ],
    badge: 'Completed · Autumn 2025',
  },
];

export const DEFAULT_USER_SAVED_SLUGS = ['sajek-slow-high', 'saint-martin-blue'];
