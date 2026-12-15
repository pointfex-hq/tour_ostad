import { Int32, Long, ObjectId, type Document } from 'mongodb';
import { COLLECTIONS } from '../collection-names';

export type DemoSeedBatch = {
  collection: string;
  documents: Document[];
};

const id = (value: number) => ObjectId.createFromHexString(value.toString(16).padStart(24, '0'));
const integer = (value: number) => new Int32(value);
const money = (amount: number) => ({ amount: Long.fromNumber(amount), currency: 'BDT' });

export const DEMO_IDS = {
  roles: {
    admin: id(1),
    manager: id(2),
    guide: id(3),
    staff: id(4),
    customer: id(5),
  },
  users: {
    admin: id(101),
    manager: id(102),
    guide: id(103),
    staff: id(104),
    customer: id(105),
  },
  packages: {
    sajek: id(201),
    saintMartin: id(202),
    sylhetDraft: id(203),
  },
  departures: {
    sajekAvailable: id(301),
    sajekSoldOut: id(302),
    saintMartinLimited: id(303),
    sylhetDraft: id(304),
  },
  bookings: {
    pending: id(401),
    confirmed: id(402),
    completed: id(403),
  },
  payments: {
    pendingVerification: id(501),
    verified: id(502),
    completedVerified: id(503),
  },
  staff: {
    manager: id(601),
    guide: id(602),
    support: id(603),
  },
  coupon: id(701),
} as const;

export function buildDemoSeedData(now = new Date()): DemoSeedBatch[] {
  const createdAt = new Date('2026-12-07T06:00:00.000Z');
  const verifiedAt = new Date('2026-12-07T07:00:00.000Z');
  const sajekStart = new Date('2027-01-15T00:00:00.000Z');
  const sajekEnd = new Date('2027-01-17T00:00:00.000Z');
  const sajekSoldOutStart = new Date('2027-02-05T00:00:00.000Z');
  const sajekSoldOutEnd = new Date('2027-02-07T00:00:00.000Z');
  const saintMartinStart = new Date('2027-01-22T00:00:00.000Z');
  const saintMartinEnd = new Date('2027-01-24T00:00:00.000Z');
  const sylhetStart = new Date('2027-03-12T00:00:00.000Z');
  const sylhetEnd = new Date('2027-03-13T00:00:00.000Z');

  const roles = [
    ['Admin', DEMO_IDS.roles.admin],
    ['TourManager', DEMO_IDS.roles.manager],
    ['Guide', DEMO_IDS.roles.guide],
    ['Staff', DEMO_IDS.roles.staff],
    ['Customer', DEMO_IDS.roles.customer],
  ].map(([name, _id]) => ({ _id, name, description: `${name} demo role`, createdAt, updatedAt: now }));

  const users = [
    {
      _id: DEMO_IDS.users.admin,
      name: 'Demo Admin',
      email: 'admin.demo@tourostat.test',
      emailNormalized: 'admin.demo@tourostat.test',
      mobile: '+8801700000101',
      mobileNormalized: '+8801700000101',
    },
    {
      _id: DEMO_IDS.users.manager,
      name: 'Demo Tour Manager',
      email: 'manager.demo@tourostat.test',
      emailNormalized: 'manager.demo@tourostat.test',
      mobile: '+8801700000102',
      mobileNormalized: '+8801700000102',
    },
    {
      _id: DEMO_IDS.users.guide,
      name: 'Demo Guide',
      email: 'guide.demo@tourostat.test',
      emailNormalized: 'guide.demo@tourostat.test',
      mobile: '+8801700000103',
      mobileNormalized: '+8801700000103',
    },
    {
      _id: DEMO_IDS.users.staff,
      name: 'Demo Support Staff',
      email: 'staff.demo@tourostat.test',
      emailNormalized: 'staff.demo@tourostat.test',
      mobile: '+8801700000104',
      mobileNormalized: '+8801700000104',
    },
    {
      _id: DEMO_IDS.users.customer,
      name: 'Demo Customer',
      email: 'customer.demo@tourostat.test',
      emailNormalized: 'customer.demo@tourostat.test',
      mobile: '+8801700000105',
      mobileNormalized: '+8801700000105',
    },
  ].map((user) => ({
    ...user,
    passwordHash: null,
    preferredLanguage: 'en',
    status: 'Active',
    emailVerifiedAt: verifiedAt,
    lastLoginAt: null,
    createdAt,
    updatedAt: now,
  }));

  const userRoles = [
    [DEMO_IDS.users.admin, DEMO_IDS.roles.admin],
    [DEMO_IDS.users.manager, DEMO_IDS.roles.manager],
    [DEMO_IDS.users.guide, DEMO_IDS.roles.guide],
    [DEMO_IDS.users.staff, DEMO_IDS.roles.staff],
    [DEMO_IDS.users.customer, DEMO_IDS.roles.customer],
  ].map(([userId, roleId], index) => ({
    _id: id(150 + index),
    userId,
    roleId,
    assignedBy: DEMO_IDS.users.admin,
    createdAt,
  }));

  const packages = [
    {
      _id: DEMO_IDS.packages.sajek,
      slug: 'sajek-slow-high',
      title: 'Sajek, Slow & High',
      titleBn: 'সাজেক, ধীরে এবং উঁচুতে',
      description: 'Clouds, quiet trails, and a little more time to take it all in.',
      descriptionBn: 'মেঘ, শান্ত পথ আর ধীরে ভ্রমণের গল্প।',
      destination: 'Sajek',
      durationDays: integer(3),
      difficulty: 'easy',
      status: 'Published',
      startingPrice: money(8900),
      coverMediaId: null,
      galleryMediaIds: [],
      inclusions: ['Transport from Dhaka', 'Accommodation', 'Breakfast and dinner', 'Local guide'],
      exclusions: ['Personal shopping', 'Travel insurance'],
      faq: [{ question: 'Is this family friendly?', answer: 'Yes, with child pricing available.' }],
      publishedAt: verifiedAt,
      archivedAt: null,
      createdAt,
      updatedAt: now,
    },
    {
      _id: DEMO_IDS.packages.saintMartin,
      slug: 'saint-martin-blue',
      title: 'Saint Martin Blue',
      titleBn: 'সেন্ট মার্টিন ব্লু',
      description: 'Salt air, clear water, and slow afternoons at the edge of the map.',
      descriptionBn: 'নোনা বাতাস, স্বচ্ছ জল আর ধীর বিকেল।',
      destination: 'Saint Martin',
      durationDays: integer(3),
      difficulty: 'easy',
      status: 'Published',
      startingPrice: money(11900),
      coverMediaId: null,
      galleryMediaIds: [],
      inclusions: ['Ferry tickets', 'Island accommodation', 'Breakfast', 'Island transfers'],
      exclusions: ['Lunch and dinner', 'Personal expenses'],
      faq: [{ question: 'Where is the meeting point?', answer: 'Kolatoli, Cox’s Bazar.' }],
      publishedAt: verifiedAt,
      archivedAt: null,
      createdAt,
      updatedAt: now,
    },
    {
      _id: DEMO_IDS.packages.sylhetDraft,
      slug: 'sylhet-tea-trails',
      title: 'Sylhet Tea Trails',
      titleBn: 'সিলেট টি ট্রেইলস',
      description: 'Tea gardens, river bends, and a green reset.',
      descriptionBn: 'চা-বাগান, নদীর বাঁক আর সবুজে ফেরা।',
      destination: 'Sylhet',
      durationDays: integer(2),
      difficulty: 'moderate',
      status: 'Draft',
      startingPrice: money(6700),
      coverMediaId: null,
      galleryMediaIds: [],
      inclusions: ['AC transport', 'Guesthouse', 'Breakfast'],
      exclusions: ['Lunch', 'Personal expenses'],
      faq: [],
      publishedAt: null,
      archivedAt: null,
      createdAt,
      updatedAt: now,
    },
  ];

  const itineraryDays = [
    [801, DEMO_IDS.packages.sajek, 1, 'Arrive softly', 'Meet the crew and watch the landscape change.'],
    [802, DEMO_IDS.packages.sajek, 2, 'Go a little further', 'Take a guided trail and enjoy a quiet sunset.'],
    [803, DEMO_IDS.packages.sajek, 3, 'Take the long way home', 'One last walk and the journey back to Dhaka.'],
    [804, DEMO_IDS.packages.saintMartin, 1, 'Meet the sea', 'Arrive on the island and walk the western shore.'],
    [805, DEMO_IDS.packages.saintMartin, 2, 'Blue all day', 'Boat time, coral views, and sunset.'],
    [806, DEMO_IDS.packages.saintMartin, 3, 'One last tide', 'A quiet breakfast before returning.'],
    [807, DEMO_IDS.packages.sylhetDraft, 1, 'Into the green', 'Tea garden walks and a local lunch.'],
    [808, DEMO_IDS.packages.sylhetDraft, 2, 'River light', 'Morning by the water and return to Dhaka.'],
  ].map(([value, packageId, dayNumber, title, body]) => ({
    _id: id(value as number),
    packageId,
    dayNumber: integer(dayNumber as number),
    title,
    titleBn: null,
    body,
    bodyBn: null,
    location: null,
    mediaIds: [],
    createdAt,
    updatedAt: now,
  }));

  const departures = [
    {
      _id: DEMO_IDS.departures.sajekAvailable,
      packageId: DEMO_IDS.packages.sajek,
      startDate: sajekStart,
      endDate: sajekEnd,
      meetingPoint: 'Dhanmondi, Dhaka',
      capacity: integer(20),
      confirmedSeats: integer(4),
      status: 'Scheduled',
      publishedAt: verifiedAt,
    },
    {
      _id: DEMO_IDS.departures.sajekSoldOut,
      packageId: DEMO_IDS.packages.sajek,
      startDate: sajekSoldOutStart,
      endDate: sajekSoldOutEnd,
      meetingPoint: 'Dhanmondi, Dhaka',
      capacity: integer(12),
      confirmedSeats: integer(12),
      status: 'Scheduled',
      publishedAt: verifiedAt,
    },
    {
      _id: DEMO_IDS.departures.saintMartinLimited,
      packageId: DEMO_IDS.packages.saintMartin,
      startDate: saintMartinStart,
      endDate: saintMartinEnd,
      meetingPoint: 'Kolatoli, Cox’s Bazar',
      capacity: integer(20),
      confirmedSeats: integer(18),
      status: 'Scheduled',
      publishedAt: verifiedAt,
    },
    {
      _id: DEMO_IDS.departures.sylhetDraft,
      packageId: DEMO_IDS.packages.sylhetDraft,
      startDate: sylhetStart,
      endDate: sylhetEnd,
      meetingPoint: 'Kamalapur, Dhaka',
      capacity: integer(16),
      confirmedSeats: integer(0),
      status: 'Draft',
      publishedAt: null,
    },
  ].map((departure) => ({
    ...departure,
    bookingOpensAt: null,
    bookingClosesAt: null,
    cancellationReason: null,
    createdAt,
    updatedAt: now,
  }));

  const priceTiers = [
    [901, DEMO_IDS.departures.sajekAvailable, 'adult', 8900],
    [902, DEMO_IDS.departures.sajekAvailable, 'child', 6900],
    [903, DEMO_IDS.departures.sajekAvailable, 'infant', 0],
    [904, DEMO_IDS.departures.sajekSoldOut, 'adult', 8900],
    [905, DEMO_IDS.departures.sajekSoldOut, 'child', 6900],
    [906, DEMO_IDS.departures.sajekSoldOut, 'infant', 0],
    [907, DEMO_IDS.departures.saintMartinLimited, 'adult', 11900],
    [908, DEMO_IDS.departures.saintMartinLimited, 'child', 8900],
    [909, DEMO_IDS.departures.saintMartinLimited, 'infant', 0],
    [910, DEMO_IDS.departures.sylhetDraft, 'adult', 6700],
    [911, DEMO_IDS.departures.sylhetDraft, 'child', 5200],
    [912, DEMO_IDS.departures.sylhetDraft, 'infant', 0],
  ].map(([value, departureId, participantType, amount]) => ({
    _id: id(value as number),
    departureId,
    participantType,
    amount: money(amount as number),
    activeFrom: null,
    activeTo: null,
    createdAt,
    updatedAt: now,
  }));

  const participantCounts = (adult: number, child: number, infant: number) => ({
    adult: integer(adult),
    child: integer(child),
    infant: integer(infant),
  });
  const contact = {
    name: 'Demo Customer',
    email: 'customer.demo@tourostat.test',
    mobile: '+8801700000105',
  };
  const bookings = [
    {
      _id: DEMO_IDS.bookings.pending,
      reference: 'TO-DEMO-001',
      packageId: DEMO_IDS.packages.sajek,
      departureId: DEMO_IDS.departures.sajekAvailable,
      status: 'Pending',
      participantCounts: participantCounts(2, 1, 0),
      subtotal: money(24700),
      total: money(24700),
    },
    {
      _id: DEMO_IDS.bookings.confirmed,
      reference: 'TO-DEMO-002',
      packageId: DEMO_IDS.packages.saintMartin,
      departureId: DEMO_IDS.departures.saintMartinLimited,
      status: 'Confirmed',
      participantCounts: participantCounts(2, 0, 0),
      subtotal: money(23800),
      total: money(23800),
    },
    {
      _id: DEMO_IDS.bookings.completed,
      reference: 'TO-DEMO-003',
      packageId: DEMO_IDS.packages.sajek,
      departureId: DEMO_IDS.departures.sajekSoldOut,
      status: 'Completed',
      participantCounts: participantCounts(1, 0, 0),
      subtotal: money(8900),
      total: money(8900),
    },
  ].map((booking) => ({
    ...booking,
    userId: DEMO_IDS.users.customer,
    guestEmailNormalized: null,
    contact,
    discount: money(0),
    serviceFee: money(0),
    couponId: null,
    confirmedAt: booking.status === 'Pending' ? null : verifiedAt,
    cancelledAt: null,
    completedAt: booking.status === 'Completed' ? new Date('2026-12-10T12:00:00.000Z') : null,
    createdAt,
    updatedAt: now,
  }));

  const seatHolds = [
    {
      _id: id(1001),
      bookingId: DEMO_IDS.bookings.pending,
      departureId: DEMO_IDS.departures.sajekAvailable,
      participantCounts: participantCounts(2, 1, 0),
      seatCount: integer(3),
      status: 'Active',
      expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
      consumedAt: null,
      releasedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const payments = [
    {
      _id: DEMO_IDS.payments.pendingVerification,
      bookingId: DEMO_IDS.bookings.pending,
      paymentType: 'Full',
      channel: 'Manual',
      method: 'bKash',
      status: 'PendingVerification',
      amount: money(24700),
      tranId: 'DEMO-BKASH-001',
      senderMobile: '+8801700000105',
      verifiedAt: null,
      idempotencyKey: 'demo-payment-001',
    },
    {
      _id: DEMO_IDS.payments.verified,
      bookingId: DEMO_IDS.bookings.confirmed,
      paymentType: 'Full',
      channel: 'SSLCommerz',
      method: 'Card',
      status: 'Verified',
      amount: money(23800),
      tranId: 'DEMO-SSLCZ-002',
      senderMobile: null,
      verifiedAt,
      idempotencyKey: 'demo-payment-002',
    },
    {
      _id: DEMO_IDS.payments.completedVerified,
      bookingId: DEMO_IDS.bookings.completed,
      paymentType: 'Full',
      channel: 'Manual',
      method: 'Nagad',
      status: 'Verified',
      amount: money(8900),
      tranId: 'DEMO-NAGAD-003',
      senderMobile: '+8801700000105',
      verifiedAt,
      idempotencyKey: 'demo-payment-003',
    },
  ].map((payment) => ({
    ...payment,
    proofMediaId: null,
    rejectionReason: null,
    verifiedBy: payment.status === 'Verified' ? DEMO_IDS.users.admin : null,
    createdAt,
    updatedAt: now,
  }));

  const staff = [
    [DEMO_IDS.staff.manager, DEMO_IDS.users.manager, 'EMP-DEMO-01', 'TourManager'],
    [DEMO_IDS.staff.guide, DEMO_IDS.users.guide, 'EMP-DEMO-02', 'Guide'],
    [DEMO_IDS.staff.support, DEMO_IDS.users.staff, 'EMP-DEMO-03', 'Staff'],
  ].map(([_id, userId, employeeCode, role]) => ({
    _id,
    userId,
    employeeCode,
    role,
    status: 'Active',
    emergencyContact: null,
    joinedAt: createdAt,
    disabledAt: null,
    createdAt,
    updatedAt: now,
  }));

  const staffAssignments = [
    {
      _id: id(1101),
      staffId: DEMO_IDS.staff.guide,
      departureId: DEMO_IDS.departures.sajekAvailable,
      assignmentRole: 'LeadGuide',
    },
    {
      _id: id(1102),
      staffId: DEMO_IDS.staff.support,
      departureId: DEMO_IDS.departures.sajekAvailable,
      assignmentRole: 'SupportStaff',
    },
  ].map((assignment) => ({
    ...assignment,
    startsAt: sajekStart,
    endsAt: sajekEnd,
    status: 'Assigned',
    assignedBy: DEMO_IDS.users.manager,
    checkedInAt: null,
    createdAt,
    updatedAt: now,
  }));

  const participants = [
    ['Demo Customer', 'adult', null],
    ['Demo Traveller Two', 'adult', '+8801700000202'],
  ].map(([name, type, mobile], index) => ({
    _id: id(1201 + index),
    bookingId: DEMO_IDS.bookings.confirmed,
    departureId: DEMO_IDS.departures.saintMartinLimited,
    type,
    name,
    mobile,
    emergencyContact: null,
    sensitiveDataRef: null,
    roomLabel: null,
    seatLabel: null,
    arrivalStatus: 'Pending',
    createdAt,
    updatedAt: now,
  }));

  const coupons = [
    {
      _id: DEMO_IDS.coupon,
      code: 'WELCOME10',
      status: 'Active',
      discountType: 'Percentage',
      discountValue: Long.fromNumber(10),
      minimumBookingAmount: money(5000),
      maximumDiscount: money(1500),
      usageLimit: integer(100),
      perCustomerLimit: integer(1),
      validFrom: createdAt,
      validUntil: new Date('2027-12-31T17:59:59.000Z'),
      packageIds: [],
      createdAt,
      updatedAt: now,
    },
  ];

  const cmsContent = [
    ['home', 'Home', 'en', 'Find your next Bangladesh story', 'Curated journeys with trusted local teams.'],
    ['faq', 'FAQ', 'en', 'Frequently asked questions', 'Booking, payment, cancellation, and travel guidance.'],
    ['terms', 'Terms', 'en', 'Tour Ostad terms', 'Demo terms content for development and presentation.'],
  ].map(([slug, contentType, language, title, body], index) => ({
    _id: id(1301 + index),
    version: integer(1),
    history: [],
    displayOrder: integer(index),
    slug,
    contentType,
    language,
    title,
    body,
    status: 'Published',
    mediaIds: [],
    publishedAt: verifiedAt,
    createdAt,
    updatedAt: now,
  }));

  const reviews = [
    {
      _id: id(1401),
      bookingId: DEMO_IDS.bookings.completed,
      packageId: DEMO_IDS.packages.sajek,
      userId: DEMO_IDS.users.customer,
      rating: integer(5),
      title: 'A calm and memorable journey',
      body: 'The demo guide, schedule, and accommodation were well coordinated.',
      status: 'Approved',
      moderatedBy: DEMO_IDS.users.admin,
      moderatedAt: verifiedAt,
      response: null,
      createdAt,
      updatedAt: now,
    },
  ];

  const notifications = [
    {
      _id: id(1501),
      eventId: 'demo.booking.confirmed',
      subjectType: 'booking',
      subjectId: DEMO_IDS.bookings.confirmed.toHexString(),
      recipientUserId: DEMO_IDS.users.customer,
      templateKey: 'booking-confirmed',
      channel: 'InApp',
      status: 'Read',
      subject: 'Booking confirmed',
      body: 'Your demo Saint Martin booking is confirmed.',
      data: { bookingId: DEMO_IDS.bookings.confirmed.toHexString() },
      attemptCount: integer(1),
      nextAttemptAt: null,
      sentAt: verifiedAt,
      readAt: verifiedAt,
      failureReason: null,
      createdAt,
      updatedAt: now,
    },
  ];

  return [
    { collection: COLLECTIONS.roles, documents: roles },
    { collection: COLLECTIONS.users, documents: users },
    { collection: COLLECTIONS.userRoles, documents: userRoles },
    { collection: COLLECTIONS.packages, documents: packages },
    { collection: COLLECTIONS.itineraryDays, documents: itineraryDays },
    { collection: COLLECTIONS.departures, documents: departures },
    { collection: COLLECTIONS.priceTiers, documents: priceTiers },
    { collection: COLLECTIONS.bookings, documents: bookings },
    { collection: COLLECTIONS.seatHolds, documents: seatHolds },
    { collection: COLLECTIONS.payments, documents: payments },
    { collection: COLLECTIONS.staff, documents: staff },
    { collection: COLLECTIONS.staffAssignments, documents: staffAssignments },
    { collection: COLLECTIONS.participants, documents: participants },
    { collection: COLLECTIONS.coupons, documents: coupons },
    { collection: COLLECTIONS.cmsContent, documents: cmsContent },
    { collection: COLLECTIONS.reviews, documents: reviews },
    { collection: COLLECTIONS.notifications, documents: notifications },
  ];
}
