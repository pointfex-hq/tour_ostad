import { tours as defaultMockTours } from './mock-data';
import {
  travellerManifest,
  type TravellerRecord,
} from '@/app/staff/manifest/roster';
import {
  DEFAULT_COMPANY_SETTINGS,
  type CompanySettings,
} from './settings/company-settings-shared';

export type ScheduleSlot = {
  time: string;
  window: string;
  activity: string;
};

export type AdminItineraryDay = {
  day: string;
  title: string;
  body: string;
  pace: string;
  staffNote: string;
  slots: ScheduleSlot[];
};

export type AdminTourPackage = {
  id: string;
  slug: string;
  title: string;
  destination: string;
  durationDays: number;
  difficulty: 'easy' | 'moderate' | 'challenging';
  tag: string;
  description: string;
  startingPrice: number;
  adultPrice: number;
  childPrice: number;
  infantPrice: number;
  coverImage: string;
  galleryImages: string[];
  departureId: string;
  departureDate: string;
  endDate: string;
  meetingPoint: string;
  capacity: number;
  seatsLeft: number;
  status: 'Published' | 'Draft' | 'Archived';
  inclusions: string[];
  exclusions: string[];
  itinerary: AdminItineraryDay[];
};

export type AdminBookingStatus =
  | 'Confirmed'
  | 'Review Queue'
  | 'Pending SSLCommerz'
  | 'Completed'
  | 'Cancelled';

export type AdminBookingRecord = {
  id: string;
  reference: string;
  customerName: string;
  email: string;
  mobile: string;
  tourTitle: string;
  destination: string;
  departureDate: string;
  endDate: string;
  adults: number;
  children: number;
  infants: number;
  totalBdt: number;
  status: AdminBookingStatus;
  paymentMethod: 'SSLCommerz';
  sslTransactionId: string;
  sslChannel: string;
  bookedAt: string;
  roomAssignment: string;
  notes: string;
};

export type AdminParticipantRecord = TravellerRecord & {
  checkedIn: boolean;
};

export type AdminCustomRequest = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  destination: string;
  start: string;
  end: string;
  flexible: boolean;
  adults: number;
  children: number;
  infants: number;
  group: string;
  budget: number;
  basis: string;
  type: string;
  stay: string;
  transport: string;
  notes: string;
  status: 'New' | 'Contacted' | 'Quoted' | 'Confirmed' | 'Declined' | 'Archived';
  submittedAt: string;
  adminNotes: string;
};

export type WebsiteCmsContent = {
  heroBackgroundPhoto: string;
  heroMainPhoto: string;
  floatingCardOnePhoto: string;
  floatingCardTwoPhoto: string;
  heroEyebrow: string;
  heroHeadlineStart: string;
  heroHeadlineHighlight: string;
  heroHeadlineEnd: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroPrimaryCtaUrl: string;
  heroSecondaryCta: string;
  heroSecondaryCtaUrl: string;
  heroRatingScore: string;
  heroRatingText: string;
  heroArtTop: string;
  heroArtBottom: string;
  heroStampLine1: string;
  heroStampLine2: string;
  heroStampLine3: string;
  floatingCardOneTop: string;
  floatingCardOneBottom: string;
  floatingCardTwoTop: string;
  floatingCardTwoBottom: string;
  storyEyebrow: string;
  storyHeadline: string;
  storyCopy: string;
  updatedAt: string;
};

export type WebsiteCmsPhotoKey =
  | 'heroBackgroundPhoto'
  | 'heroMainPhoto'
  | 'floatingCardOnePhoto'
  | 'floatingCardTwoPhoto';

export type WebsiteCmsImageMediaIds = Partial<Record<WebsiteCmsPhotoKey, string>>;

export type AdminStaffMember = {
  id: string;
  staffCode: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  baseCity: string;
  assignedTour: string;
  tourAccessCode: string;
  password: string;
  status: 'Active' | 'On duty' | 'Invited' | 'On leave' | 'Suspended';
  languages: string[];
  invitedAt: string;
  lastLogin: string;
};

export type TourHistoryRecord = {
  id: string;
  tourTitle: string;
  destination: string;
  departureDate: string;
  endDate: string;
  durationDays: number;
  travellersServed: number;
  capacity: number;
  revenueBdt: number;
  leadGuide: string;
  rating: number;
  status: 'Completed' | 'Cancelled' | 'Archived';
  incidentsCount: number;
  coverImage: string;
  highlights: string[];
  postTripSummary: string;
  settlementRef: string;
};

export type AdminSettingsData = CompanySettings;

export type AdminProfileData = {
  fullName: string;
  profession: string;
  email: string;
  phone: string;
  officeLocation: string;
  bio: string;
  avatarUrl: string;
  twoFactorEnabled: boolean;
  passwordLastChanged: string;
};

export type AdminNotificationCategory =
  | 'Payments'
  | 'Custom Requests'
  | 'Staff Activity'
  | 'Tours & Operations';

export type AdminNotificationSeverity = 'info' | 'success' | 'warning' | 'urgent';

export type AdminNotificationItem = {
  id: string;
  category: AdminNotificationCategory;
  severity: AdminNotificationSeverity;
  icon: string;
  title: string;
  body: string;
  actor: string;
  timestamp: string;
  actionLabel: string;
  actionHref: string;
  read: boolean;
  dismissed: boolean;
};

export const STORE_KEYS = {
  tours: 'tour-ostad-admin-tours-v1',
  bookings: 'tour-ostad-admin-bookings-v1',
  participants: 'tour-ostad-admin-participants-v1',
  customRequests: 'tour-ostad-admin-custom-requests-v1',
  staff: 'tour-ostad-admin-staff-v1',
  history: 'tour-ostad-admin-history-v1',
  settings: 'tour-ostad-admin-settings-v1',
  profile: 'tour-ostad-admin-profile-v1',
  notifications: 'tour-ostad-admin-notifications-v1',
} as const;

export const STORE_EVENT = 'tour-ostad-admin-store-updated';
export const ACCOUNT_PROFILE_UPDATED_EVENT = 'tour-ostad-account-profile-updated';

export const DEFAULT_CMS: WebsiteCmsContent = {
  heroBackgroundPhoto: '/assets/trip-1.jpg',
  heroMainPhoto: '/assets/hero-bangladesh.png',
  floatingCardOnePhoto: '/assets/sajek-card.png',
  floatingCardTwoPhoto: '/assets/saint-martin-card.png',
  heroEyebrow: "The Bangladesh you haven't met yet",
  heroHeadlineStart: 'Take the',
  heroHeadlineHighlight: 'scenic',
  heroHeadlineEnd: 'route.',
  heroSubtitle:
    'Thoughtful trips across Bangladesh, made for people who want to feel a place - not just see it.',
  heroPrimaryCta: 'Find your next story',
  heroPrimaryCtaUrl: '/catalog',
  heroSecondaryCta: 'Why Tour Ostad?',
  heroSecondaryCtaUrl: '/about',
  heroRatingScore: '4.9/5',
  heroRatingText: 'from 1,200+ curious travellers',
  heroArtTop: 'EXPLORE',
  heroArtBottom: 'BANGLADESH',
  heroStampLine1: 'GOOD',
  heroStampLine2: 'TRIPS',
  heroStampLine3: 'ONLY',
  floatingCardOneTop: 'Slow days',
  floatingCardOneBottom: 'in Sajek',
  floatingCardTwoTop: 'Blue days',
  floatingCardTwoBottom: 'in Saint Martin',
  storyEyebrow: 'A different kind of travel company',
  storyHeadline: 'The road is the point.',
  storyCopy:
    'Tour Ostad is your local friend with a very long list of places to go. We build trips that feel considered, human, and a little bit unexpected.',
  updatedAt: 'Default published version',
};

export function encodeWebsiteCmsBody(
  content: WebsiteCmsContent,
  imageMediaIds: WebsiteCmsImageMediaIds,
): string {
  return JSON.stringify({ schemaVersion: 1, content, imageMediaIds })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

export function decodeWebsiteCmsBody(body: string): {
  content: WebsiteCmsContent;
  imageMediaIds: WebsiteCmsImageMediaIds;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error('The saved homepage content is invalid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The saved homepage content has an invalid format.');
  }

  const root = parsed as Record<string, unknown>;
  const source =
    root.content && typeof root.content === 'object' && !Array.isArray(root.content)
      ? (root.content as Record<string, unknown>)
      : root;
  const hasHeroContent = (Object.keys(DEFAULT_CMS) as Array<keyof WebsiteCmsContent>)
    .some((key) => typeof source[key] === 'string');
  if (!hasHeroContent) {
    throw new Error('The saved homepage content does not contain hero fields.');
  }

  const content = { ...DEFAULT_CMS };
  for (const key of Object.keys(DEFAULT_CMS) as Array<keyof WebsiteCmsContent>) {
    if (typeof source[key] === 'string') {
      Object.assign(content, { [key]: source[key] });
    }
  }

  const rawMediaIds =
    root.imageMediaIds &&
    typeof root.imageMediaIds === 'object' &&
    !Array.isArray(root.imageMediaIds)
      ? (root.imageMediaIds as Record<string, unknown>)
      : {};
  const imageMediaIds: WebsiteCmsImageMediaIds = {};
  for (const key of [
    'heroBackgroundPhoto',
    'heroMainPhoto',
    'floatingCardOnePhoto',
    'floatingCardTwoPhoto',
  ] satisfies WebsiteCmsPhotoKey[]) {
    const id = rawMediaIds[key];
    if (typeof id === 'string' && /^[a-f\d]{24}$/i.test(id)) {
      imageMediaIds[key] = id;
    }
  }

  return { content, imageMediaIds };
}

const DEFAULT_ITINERARY_EXTRAS: Record<
  string,
  Array<{ pace: string; staffNote: string; slots: ScheduleSlot[] }>
> = {
  'pkg-sajek': [
    {
      pace: 'Departure & hill climb',
      staffNote:
        'Confirm army escort slot timing at Baghaihat checkpoint 45 minutes prior to convoy arrival.',
      slots: [
        {
          time: '06:30',
          window: 'Morning',
          activity:
            'Complete manifest check-in at Dhanmondi, confirm luggage tags, and depart on schedule.',
        },
        {
          time: '13:00',
          window: 'Midday',
          activity:
            'Highway lunch stop at Comilla; run headcount check before switching to Chander Gari hill convoy.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Arrive at Ruilui Para, distribute cottage keys, host sunset walk, and confirm dinner time.',
        },
      ],
    },
    {
      pace: 'Trail & viewpoints',
      staffNote:
        'Double-check motion-sickness remedies and light jackets for guests before the evening breeze drops temperatures.',
      slots: [
        {
          time: '06:00',
          window: 'Sunrise',
          activity:
            'Optional sunrise cloud-watch from veranda followed by hot local breakfast.',
        },
        {
          time: '10:30',
          window: 'Midday',
          activity:
            'Guided Konglak ridge walk and village craft stop; carry group first-aid kit and extra water.',
        },
        {
          time: '17:15',
          window: 'Sunset',
          activity:
            'Helipad golden-hour gathering, group photo, and evening BBQ / local dinner briefing.',
        },
      ],
    },
    {
      pace: 'Checkout & return',
      staffNote:
        'Verify every guest has collected their bags and send the safe-arrival update to the office dashboard.',
      slots: [
        {
          time: '07:30',
          window: 'Morning',
          activity:
            'Final valley tea, cottage room inspection for left-behind items, and luggage load.',
        },
        {
          time: '11:00',
          window: 'Midday',
          activity:
            'Convoy descent toward Khagrachari with a scenic river-bridge rest & lunch break.',
        },
        {
          time: '20:30',
          window: 'Evening',
          activity:
            'Arrive back at Dhaka drop-off point; log final checkpoint and trip completion note.',
        },
      ],
    },
  ],
  'pkg-saint-martin': [
    {
      pace: 'Ferry crossing',
      staffNote:
        'Monitor Coast Guard sailing clearance the night before departure and keep printed guest NID copies ready.',
      slots: [
        {
          time: '07:00',
          window: 'Morning',
          activity:
            'Gather group at pier, distribute verified ferry boarding passes, and verify life-vest access.',
        },
        {
          time: '13:30',
          window: 'Afternoon',
          activity:
            'Island transfer to western beach resort, room check-in, and coastal safety orientation.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Guided sunset beach walk and dinner spot recommendations along the shore.',
        },
      ],
    },
    {
      pace: 'Ocean & coral day',
      staffNote:
        'Check dietary allergies (shellfish/prawn) with the kitchen team at least 3 hours before dinner.',
      slots: [
        {
          time: '08:30',
          window: 'Morning',
          activity:
            'Charter boat trip toward Chera Dwip with coral spotting and reef-safety briefing.',
        },
        {
          time: '14:00',
          window: 'Afternoon',
          activity:
            'Free swim / rest hours; confirm afternoon tide timings before guests enter the water.',
        },
        {
          time: '19:00',
          window: 'Evening',
          activity:
            'Beachside seafood BBQ dinner and next-day return ferry schedule reminder.',
        },
      ],
    },
    {
      pace: 'Return voyage',
      staffNote:
        'Arrive at the island pier 40 minutes early to secure group seating together on the return ferry.',
      slots: [
        {
          time: '08:00',
          window: 'Morning',
          activity:
            'Relaxed breakfast, room checkout, and final souvenir time near the jetty.',
        },
        {
          time: '14:30',
          window: 'Afternoon',
          activity:
            'Board return ferry with full headcount confirmation before gangway closes.',
        },
        {
          time: '18:30',
          window: 'Evening',
          activity:
            'Mainland arrival and onward coach connection; close trip manifest.',
        },
      ],
    },
  ],
  'pkg-sylhet': [
    {
      pace: 'Tea trails & hills',
      staffNote:
        'Keep spare ponchos and umbrellas in the vehicle trunk in case of sudden Sylhet showers.',
      slots: [
        {
          time: '07:00',
          window: 'Morning',
          activity:
            'Board AC transport at Kamalapur, verify attendance, and share morning snacks.',
        },
        {
          time: '13:00',
          window: 'Midday',
          activity:
            'Arrive in Sylhet, local lunch stop, and guided walk across Malini Chora tea terraces.',
        },
        {
          time: '17:30',
          window: 'Evening',
          activity:
            'Guesthouse check-in, seven-layer tea tasting, and relaxed evening briefing.',
        },
      ],
    },
    {
      pace: 'River morning & return',
      staffNote:
        'Remind guests to wear quick-dry footwear for riverside boarding steps.',
      slots: [
        {
          time: '07:30',
          window: 'Morning',
          activity:
            'Breakfast and morning boat ride along clear river bends with life jackets provided.',
        },
        {
          time: '12:30',
          window: 'Midday',
          activity:
            'Scenic lookout pause and quick spice-market stop before starting return drive.',
        },
        {
          time: '19:30',
          window: 'Evening',
          activity:
            'Drop-off in Dhaka and submit final checkpoint update.',
        },
      ],
    },
  ],
};

export const DEFAULT_ADMIN_TOURS: AdminTourPackage[] = defaultMockTours.map(
  (t) => {
    const dep = t.departures[0];
    const extras = DEFAULT_ITINERARY_EXTRAS[t.id] ?? [];
    return {
      id: t.id,
      slug: t.slug,
      title: t.title,
      destination: t.destination,
      durationDays: t.durationDays,
      difficulty: t.difficulty,
      tag: t.tag,
      description: t.description,
      startingPrice: t.startingPrice.amount,
      adultPrice: dep.prices.adult,
      childPrice: dep.prices.child,
      infantPrice: dep.prices.infant,
      coverImage: t.coverImage.url,
      galleryImages: [t.coverImage.url, '/assets/hero-bangladesh.png'],
      departureId: dep.id,
      departureDate: dep.date,
      endDate: dep.endDate,
      meetingPoint: dep.meetingPoint,
      capacity: dep.capacity,
      seatsLeft: dep.seatsLeft,
      status: 'Published',
      inclusions: [...t.inclusions],
      exclusions: [...t.exclusions],
      itinerary: t.itinerary.map((day, idx) => ({
        day: day.day,
        title: day.title,
        body: day.body,
        pace: extras[idx]?.pace ?? 'Guided exploration',
        staffNote:
          extras[idx]?.staffNote ??
          'Verify headcount and confirm local transport schedule.',
        slots: extras[idx]?.slots ?? [
          { time: '08:00', window: 'Morning', activity: day.body },
        ],
      })),
    };
  },
);

export const DEFAULT_BOOKINGS: AdminBookingRecord[] = [
  {
    id: 'bkg-1',
    reference: 'TO-2618',
    customerName: 'Sifat Rahman',
    email: 'sifat.rahman@example.com',
    mobile: '+880 1712-345678',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    adults: 2,
    children: 1,
    infants: 0,
    totalBdt: 24700,
    status: 'Review Queue',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2618-88412',
    sslChannel: 'bKash via SSLCommerz',
    bookedAt: '08 Dec 2026 · 14:22',
    roomAssignment: 'Ruilui Ridge Cottage #02',
    notes: 'Requested window seat on morning hill convoy; travelling with child.',
  },
  {
    id: 'bkg-2',
    reference: 'TO-2617',
    customerName: 'Nabila Karim',
    email: 'nabila.karim@example.com',
    mobile: '+880 1819-442210',
    tourTitle: 'Saint Martin Blue',
    destination: 'Saint Martin',
    departureDate: '2026-12-21',
    endDate: '2026-12-23',
    adults: 3,
    children: 0,
    infants: 0,
    totalBdt: 35700,
    status: 'Confirmed',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2617-77301',
    sslChannel: 'Visa Card via SSLCommerz',
    bookedAt: '09 Dec 2026 · 19:05',
    roomAssignment: 'Coral Breeze Suite #04',
    notes: 'Shellfish allergy flagged for island BBQ dinner.',
  },
  {
    id: 'bkg-3',
    reference: 'TO-2616',
    customerName: 'Arif Hossain',
    email: 'arif.hossain@example.com',
    mobile: '+880 1911-678902',
    tourTitle: 'Sylhet Tea Trails',
    destination: 'Sylhet',
    departureDate: '2026-12-24',
    endDate: '2026-12-25',
    adults: 2,
    children: 0,
    infants: 0,
    totalBdt: 13400,
    status: 'Confirmed',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2616-66219',
    sslChannel: 'Mastercard via SSLCommerz',
    bookedAt: '10 Dec 2026 · 10:40',
    roomAssignment: 'Meghpolli Eco Room #01',
    notes: 'Early sunrise walk enthusiast; carrying tripod gear.',
  },
  {
    id: 'bkg-4',
    reference: 'TO-2615',
    customerName: 'Tanjina Islam',
    email: 'tanjina.islam@example.com',
    mobile: '+880 1612-904512',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    adults: 2,
    children: 0,
    infants: 0,
    totalBdt: 17800,
    status: 'Pending SSLCommerz',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2615-55190',
    sslChannel: 'Awaiting SSLCommerz IPN',
    bookedAt: '11 Dec 2026 · 16:10',
    roomAssignment: 'Pending confirmation',
    notes: 'Seat hold active — waiting for SSLCommerz callback verification.',
  },
  {
    id: 'bkg-5',
    reference: 'TO-2614',
    customerName: 'Mahmudul Hasan',
    email: 'mahmudul.h@example.com',
    mobile: '+880 1755-221199',
    tourTitle: 'Saint Martin Blue',
    destination: 'Saint Martin',
    departureDate: '2026-12-21',
    endDate: '2026-12-23',
    adults: 4,
    children: 1,
    infants: 0,
    totalBdt: 56500,
    status: 'Review Queue',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2614-44102',
    sslChannel: 'Nagad via SSLCommerz',
    bookedAt: '12 Dec 2026 · 11:30',
    roomAssignment: 'Ocean View Twin #06 & #07',
    notes: 'Family group of 5; requested adjacent rooms near jetty.',
  },
  {
    id: 'bkg-6',
    reference: 'TO-2612',
    customerName: 'Farzana Chowdhury',
    email: 'farzana.c@example.com',
    mobile: '+880 1711-550981',
    tourTitle: 'Sylhet Tea Trails',
    destination: 'Sylhet',
    departureDate: '2026-12-24',
    endDate: '2026-12-25',
    adults: 1,
    children: 0,
    infants: 0,
    totalBdt: 6700,
    status: 'Cancelled',
    paymentMethod: 'SSLCommerz',
    sslTransactionId: 'SSLCZ-2612-33018',
    sslChannel: 'SSLCommerz Refund Initiated',
    bookedAt: '05 Dec 2026 · 09:15',
    roomAssignment: 'Released',
    notes: 'Cancelled 14 days prior — eligible for full SSLCommerz refund.',
  },
];

export const DEFAULT_PARTICIPANTS: AdminParticipantRecord[] = [
  ...travellerManifest.map((item, idx) => ({
    ...item,
    checkedIn: idx === 0,
  })),
  {
    id: 'trv-5',
    name: 'Mahmudul Hasan',
    initials: 'MH',
    avatarTone: 'sky',
    bookingRef: 'TO-2614',
    passengerType: 'Adult',
    tourTitle: 'Saint Martin Blue',
    destination: 'Saint Martin',
    departureDate: '2026-12-21',
    endDate: '2026-12-23',
    meetingPoint: "Kolatoli, Cox's Bazar",
    groupSummary: '4 Adults, 1 Child',
    roomAssignment: 'Ocean View Twin #06',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Verified via SSLCommerz',
    email: 'mahmudul.h@example.com',
    mobile: '+880 1755-221199',
    nidMasked: 'NID •••• 6190',
    bloodGroup: 'AB+',
    registeredAt: '12 Dec 2026 · 11:30',
    emergencyContact: {
      name: 'Roksana Hasan',
      relation: 'Spouse',
      phone: '+880 1755-221100',
    },
    dietaryNotes: 'Prefers fresh grilled fish, low oil',
    medicalNotes: 'None reported',
    specialRequest: 'Adjacent rooms requested for elderly parent.',
    checkedIn: false,
  },
  {
    id: 'trv-6',
    name: 'Tanjina Islam',
    initials: 'TI',
    avatarTone: 'mint',
    bookingRef: 'TO-2615',
    passengerType: 'Adult',
    tourTitle: 'Sylhet Tea Trails',
    destination: 'Sylhet',
    departureDate: '2026-12-24',
    endDate: '2026-12-25',
    meetingPoint: 'Kamalapur, Dhaka',
    groupSummary: '2 Adults',
    roomAssignment: 'Tea Terrace Villa #03',
    bookingStatus: 'Pending',
    paymentStatus: 'Pending',
    email: 'tanjina.islam@example.com',
    mobile: '+880 1612-904512',
    nidMasked: 'NID •••• 8823',
    bloodGroup: 'B-',
    registeredAt: '11 Dec 2026 · 16:10',
    emergencyContact: {
      name: 'Shafiqul Islam',
      relation: 'Father',
      phone: '+880 1713-900451',
    },
    dietaryNotes: 'Vegetarian options requested',
    medicalNotes: 'Carries asthma inhaler',
    specialRequest: 'Prefers quiet lower-floor room.',
    checkedIn: false,
  },
];

export const DEFAULT_CUSTOM_REQUESTS: AdminCustomRequest[] = [
  {
    id: 'cr-101',
    name: 'Zarin Tasnim',
    email: 'zarin.tasnim@example.com',
    mobile: '+880 1718-445566',
    destination: 'Bandarban & Bogalake',
    start: '2027-01-14',
    end: '2027-01-17',
    flexible: true,
    adults: 6,
    children: 0,
    infants: 0,
    group: 'Friends',
    budget: 14500,
    basis: 'Per person',
    type: 'Adventure',
    stay: 'Eco cottage',
    transport: 'Private 4x4 Chander Gari',
    notes:
      'Photography-focused group wanting early sunrise ridge walks and authentic hill cuisine.',
    status: 'New',
    submittedAt: '14 Dec 2026 · 18:40',
    adminNotes: '',
  },
  {
    id: 'cr-102',
    name: 'Dr. Ashraful Alam',
    email: 'ashraful.alam@example.com',
    mobile: '+880 1817-223399',
    destination: 'Sundarbans Private Cruiser',
    start: '2027-01-22',
    end: '2027-01-25',
    flexible: false,
    adults: 8,
    children: 3,
    infants: 1,
    group: 'Family',
    budget: 210000,
    basis: 'Total trip',
    type: 'Relaxed',
    stay: 'AC Houseboat cabins',
    transport: 'Private AC HiAce + Cruiser',
    notes:
      'Multi-generational family reunion; need senior-friendly boarding ramp and dedicated cook.',
    status: 'Quoted',
    submittedAt: '13 Dec 2026 · 11:15',
    adminNotes: 'Sent BDT 205,000 all-inclusive houseboat charter proposal.',
  },
  {
    id: 'cr-103',
    name: 'Rashedul Kabir',
    email: 'rashed.kabir@techcorp.bd',
    mobile: '+880 1912-887766',
    destination: 'Srimangal & Sylhet',
    start: '2027-02-04',
    end: '2027-02-06',
    flexible: true,
    adults: 18,
    children: 0,
    infants: 0,
    group: 'Corporate',
    budget: 185000,
    basis: 'Total trip',
    type: 'Culture & Nature',
    stay: 'Boutique tea resort',
    transport: 'AC Tourist Coach',
    notes:
      'Annual engineering team offsite with evening bonfire, tea estate tour, and Lawachara walk.',
    status: 'Contacted',
    submittedAt: '11 Dec 2026 · 15:05',
    adminNotes: 'Spoke on phone; waiting for final headcount confirmation.',
  },
  {
    id: 'cr-104',
    name: 'Sadia & Imran',
    email: 'sadia.imran@example.com',
    mobile: '+880 1711-664422',
    destination: 'Saint Martin & Teknaf',
    start: '2027-01-08',
    end: '2027-01-11',
    flexible: false,
    adults: 2,
    children: 0,
    infants: 0,
    group: 'Couple',
    budget: 48000,
    basis: 'Total trip',
    type: 'Honeymoon / Slow',
    stay: 'Sea-facing private villa',
    transport: 'Domestic flight + cruise',
    notes:
      'Anniversary getaway — private sunset dinner setup on western beach preferred.',
    status: 'Confirmed',
    submittedAt: '09 Dec 2026 · 20:30',
    adminNotes: 'Confirmed via SSLCommerz deposit link; assigned Mina Akter.',
  },
];

export const DEFAULT_STAFF: AdminStaffMember[] = [
  {
    id: 'stf-1',
    staffCode: 'TO-STF-04',
    name: 'Rafi Ahmed',
    role: 'Lead Field Guide',
    email: 'rafi.guide@tourostad.com',
    phone: '+880 1711-223344',
    baseCity: 'Dhaka',
    assignedTour: 'Sajek, Slow & High',
    tourAccessCode: 'SJK-2618',
    password: 'Rafi#Sajek26',
    status: 'On duty',
    languages: ['Bangla', 'English', 'Chakma'],
    invitedAt: '01 Oct 2026',
    lastLogin: 'Today · 09:15',
  },
  {
    id: 'stf-2',
    staffCode: 'TO-STF-07',
    name: 'Mina Akter',
    role: 'Trip Coordinator',
    email: 'mina.ops@tourostad.com',
    phone: '+880 1815-774422',
    baseCity: "Cox's Bazar",
    assignedTour: 'Saint Martin Blue',
    tourAccessCode: 'SMT-2621',
    password: 'Mina#Coral26',
    status: 'Active',
    languages: ['Bangla', 'English', 'Chittagonian'],
    invitedAt: '12 Oct 2026',
    lastLogin: 'Yesterday · 21:04',
  },
  {
    id: 'stf-3',
    staffCode: 'TO-STF-11',
    name: 'Tanvir Hasan',
    role: 'Co-Guide',
    email: 'tanvir.field@tourostad.com',
    phone: '+880 1913-552211',
    baseCity: 'Sylhet',
    assignedTour: 'Sylhet Tea Trails',
    tourAccessCode: 'SYL-2624',
    password: 'Tanvir#Tea26',
    status: 'Active',
    languages: ['Bangla', 'English', 'Sylheti'],
    invitedAt: '25 Oct 2026',
    lastLogin: '2 days ago',
  },
  {
    id: 'stf-4',
    staffCode: 'TO-STF-15',
    name: 'Kamrul Islam',
    role: 'Transport Marshal',
    email: 'kamrul.fleet@tourostad.com',
    phone: '+880 1719-993311',
    baseCity: 'Chattogram',
    assignedTour: 'Sajek, Slow & High',
    tourAccessCode: 'SJK-2618',
    password: 'Kamrul#Fleet26',
    status: 'Invited',
    languages: ['Bangla', 'Chittagonian'],
    invitedAt: '13 Dec 2026',
    lastLogin: 'Pending first sign-in',
  },
];

export const DEFAULT_HISTORY: TourHistoryRecord[] = [
  {
    id: 'hist-1',
    tourTitle: 'Sajek Monsoon Cloud Escape',
    destination: 'Sajek',
    departureDate: '2026-11-14',
    endDate: '2026-11-16',
    durationDays: 3,
    travellersServed: 12,
    capacity: 12,
    revenueBdt: 106800,
    leadGuide: 'Rafi Ahmed',
    rating: 4.9,
    status: 'Completed',
    incidentsCount: 0,
    coverImage: '/assets/sajek-card.png',
    highlights: [
      '100% seat occupancy across 12 travellers',
      'Zero convoy delays at Baghaihat escort window',
      'Sunrise cloud sea at Konglak Para rated #1 highlight',
    ],
    postTripSummary:
      'Smooth departure and return. Guests praised Ruilui Ridge Cottage hospitality and bamboo chicken dinner. All SSLCommerz settlements reconciled.',
    settlementRef: 'STL-2026-1116',
  },
  {
    id: 'hist-2',
    tourTitle: 'Saint Martin Early Season Blue',
    destination: 'Saint Martin',
    departureDate: '2026-11-05',
    endDate: '2026-11-07',
    durationDays: 3,
    travellersServed: 18,
    capacity: 20,
    revenueBdt: 214200,
    leadGuide: 'Mina Akter',
    rating: 4.8,
    status: 'Completed',
    incidentsCount: 1,
    coverImage: '/assets/saint-martin-card.png',
    highlights: [
      'Private Chera Dwip boat charter completed safely',
      '1 minor seasickness note handled by guide kit',
      '18 of 20 seats filled — 90% load factor',
    ],
    postTripSummary:
      'Strong early-season turnout. Coast Guard clearance arrived on time; ferry boarding took 25 minutes. Recommend extra shade umbrellas for Chera Dwip stop.',
    settlementRef: 'STL-2026-1108',
  },
  {
    id: 'hist-3',
    tourTitle: 'Sylhet Rain & Tea Estate Trail',
    destination: 'Sylhet',
    departureDate: '2026-10-18',
    endDate: '2026-10-19',
    durationDays: 2,
    travellersServed: 11,
    capacity: 12,
    revenueBdt: 73700,
    leadGuide: 'Tanvir Hasan',
    rating: 4.9,
    status: 'Completed',
    incidentsCount: 0,
    coverImage: '/assets/sylhet-card.png',
    highlights: [
      'Guided Malini Chora walk + seven-layer tea tasting',
      'Clear morning boat cruise with zero rain disruption',
      'All guests dropped off in Dhaka 20 mins ahead of schedule',
    ],
    postTripSummary:
      'High guest satisfaction and zero operational friction. Two couples inquired about custom Bandarban trips for winter.',
    settlementRef: 'STL-2026-1020',
  },
  {
    id: 'hist-4',
    tourTitle: 'Tanguar Haor Monsoon Houseboat',
    destination: 'Sunamganj',
    departureDate: '2026-09-25',
    endDate: '2026-09-27',
    durationDays: 3,
    travellersServed: 14,
    capacity: 14,
    revenueBdt: 133000,
    leadGuide: 'Rafi Ahmed',
    rating: 5.0,
    status: 'Completed',
    incidentsCount: 0,
    coverImage: '/assets/hero-bangladesh.png',
    highlights: [
      'Sold-out luxury wooden houseboat departure',
      'Watchtower kayaking and Niladri Lake sunset',
      '5.0/5 average post-trip review score',
    ],
    postTripSummary:
      'Highest-rated trip of the monsoon quarter. Partner boat crew delivered spotless cabins and fresh haor fish meals.',
    settlementRef: 'STL-2026-0928',
  },
  {
    id: 'hist-5',
    tourTitle: 'Bandarban Cloud Ridge Special',
    destination: 'Bandarban',
    departureDate: '2026-08-29',
    endDate: '2026-08-31',
    durationDays: 3,
    travellersServed: 0,
    capacity: 12,
    revenueBdt: 0,
    leadGuide: 'Kamrul Islam',
    rating: 0,
    status: 'Cancelled',
    incidentsCount: 1,
    coverImage: '/assets/sajek-card.png',
    highlights: [
      'Cancelled proactively due to heavy monsoon landslide advisory',
      '100% SSLCommerz automatic refunds processed within 48h',
      '6 guests rescheduled onto Sajek November departure',
    ],
    postTripSummary:
      'Safety-first cancellation following district weather alert. Zero guest complaints thanks to rapid SSLCommerz refund execution.',
    settlementRef: 'RFD-2026-0829',
  },
];

export const DEFAULT_SETTINGS: AdminSettingsData = DEFAULT_COMPANY_SETTINGS;

export const DEFAULT_ADMIN_PROFILE: AdminProfileData = {
  fullName: 'Sifat Mazib',
  profession: 'Founder & Operations Director',
  email: 'admin@tourostad.com',
  phone: '+880 1712-908877',
  officeLocation: 'Banani, Dhaka',
  bio: 'Overseeing Tour Ostad operations, field safety, curated departures, and traveller experience across Bangladesh.',
  avatarUrl: '',
  twoFactorEnabled: true,
  passwordLastChanged: '10 Dec 2026',
};

export const DEFAULT_ADMIN_NOTIFICATIONS: AdminNotificationItem[] = [
  {
    id: 'anotif-1',
    category: 'Payments',
    severity: 'warning',
    icon: '৳',
    title: 'SSLCommerz payment awaiting review — #TO-2618',
    body: 'Sifat Rahman submitted ৳ 24,700 via bKash (SSLCommerz TXN SSLCZ-2618-88412) for Sajek, Slow & High. Review and confirm seat hold.',
    actor: 'SSLCommerz Gateway',
    timestamp: '8 mins ago',
    actionLabel: 'Review booking →',
    actionHref: '/admin/bookings',
    read: false,
    dismissed: false,
  },
  {
    id: 'anotif-2',
    category: 'Custom Requests',
    severity: 'info',
    icon: '✎',
    title: 'New custom tour request from Zarin Tasnim',
    body: 'Friends group (6 adults) requesting Bandarban & Bogalake (2027-01-14 to 2027-01-17) with budget ৳ 14,500 per person.',
    actor: 'Custom Tour Planner',
    timestamp: '22 mins ago',
    actionLabel: 'Open request →',
    actionHref: '/admin/custom-tours',
    read: false,
    dismissed: false,
  },
  {
    id: 'anotif-3',
    category: 'Staff Activity',
    severity: 'success',
    icon: '◇',
    title: 'Rafi Ahmed updated Sajek journey checkpoint',
    body: 'Lead Field Guide marked "Meet-up and departure" (Dhanmondi, Dhaka) as Done and moved "Lunch stop" (Comilla) to In progress.',
    actor: 'Staff · Rafi Ahmed',
    timestamp: '45 mins ago',
    actionLabel: 'View live checkpoints →',
    actionHref: '/admin/tours',
    read: false,
    dismissed: false,
  },
  {
    id: 'anotif-4',
    category: 'Payments',
    severity: 'success',
    icon: '✓',
    title: 'SSLCommerz payment settled — #TO-2617',
    body: 'Nabila Karim completed ৳ 35,700 via Visa Card (SSLCommerz) for Saint Martin Blue (3 Adults). Booking confirmed automatically.',
    actor: 'SSLCommerz IPN',
    timestamp: '2 hours ago',
    actionLabel: 'View booking →',
    actionHref: '/admin/bookings',
    read: false,
    dismissed: false,
  },
  {
    id: 'anotif-5',
    category: 'Staff Activity',
    severity: 'urgent',
    icon: '!',
    title: 'Staff care-note & manifest check-in alert',
    body: 'Rafi Ahmed checked in Sifat Rahman (#TO-2618) and flagged Nabila Karim’s shellfish allergy note for the Sajek kitchen team.',
    actor: 'Staff · Rafi Ahmed',
    timestamp: '3 hours ago',
    actionLabel: 'Open participants →',
    actionHref: '/admin/participants',
    read: true,
    dismissed: false,
  },
  {
    id: 'anotif-6',
    category: 'Tours & Operations',
    severity: 'info',
    icon: '✦',
    title: 'Saint Martin Blue reaching high occupancy (80%)',
    body: '16 of 20 seats booked for the 2026-12-21 departure. Only 4 seats remain open on the live website.',
    actor: 'Inventory Monitor',
    timestamp: 'Yesterday · 19:20',
    actionLabel: 'Manage departures →',
    actionHref: '/admin/tours',
    read: true,
    dismissed: false,
  },
];

export function pushAdminNotification(
  input: Omit<AdminNotificationItem, 'id' | 'timestamp' | 'read' | 'dismissed'>,
) {
  if (typeof window === 'undefined') return;
  const existing = readStore<AdminNotificationItem[]>(
    STORE_KEYS.notifications,
    DEFAULT_ADMIN_NOTIFICATIONS,
  );
  const nowLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const entry: AdminNotificationItem = {
    ...input,
    id: `anotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: `Just now · ${nowLabel}`,
    read: false,
    dismissed: false,
  };
  writeStore(STORE_KEYS.notifications, [entry, ...existing].slice(0, 60));
}

export function readStore<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStore<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { key } }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Compresses any uploaded image (JPG, PNG, WebP, GIF, AVIF) to a clean data URL
 * so multiple tour & hero photos persist reliably in localStorage without quota overflows.
 */
export function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const img = new window.Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const scale = Math.min(
          1,
          maxDimension / Math.max(img.width || 1, img.height || 1),
        );
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
