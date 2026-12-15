export type TravellerRecord = {
  id: string;
  name: string;
  initials: string;
  avatarTone: 'teal' | 'sky' | 'amber' | 'mint';
  bookingRef: string;
  passengerType: 'Adult' | 'Child' | 'Infant';
  tourTitle: string;
  destination: string;
  departureDate: string;
  endDate: string;
  meetingPoint: string;
  groupSummary: string;
  roomAssignment: string;
  bookingStatus: 'Confirmed' | 'Pending' | 'Cancelled';
  paymentStatus: 'Verified via SSLCommerz' | 'Pending' | 'Refunded';
  email: string;
  mobile: string;
  nidMasked: string;
  bloodGroup: string;
  registeredAt: string;
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };
  dietaryNotes: string;
  medicalNotes: string;
  specialRequest: string;
};

export const travellerManifest: TravellerRecord[] = [
  {
    id: 'trv-1',
    name: 'Sifat Rahman',
    initials: 'SR',
    avatarTone: 'teal',
    bookingRef: 'TO-2618',
    passengerType: 'Adult',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    meetingPoint: 'Dhanmondi, Dhaka',
    groupSummary: '2 Adults, 1 Child',
    roomAssignment: 'Ruilui Ridge Cottage #02',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Verified via SSLCommerz',
    email: 'sifat.rahman@example.com',
    mobile: '+880 1712-345678',
    nidMasked: 'NID •••• 4821',
    bloodGroup: 'O+',
    registeredAt: '08 Dec 2026 · 14:22',
    emergencyContact: {
      name: 'Farhana Rahman',
      relation: 'Spouse',
      phone: '+880 1711-889922',
    },
    dietaryNotes: 'Halal — prefers less spicy hill meals',
    medicalNotes: 'None reported',
    specialRequest: 'Window seat if available on morning hill climb.',
  },
  {
    id: 'trv-2',
    name: 'Nabila Karim',
    initials: 'NK',
    avatarTone: 'sky',
    bookingRef: 'TO-2617',
    passengerType: 'Adult',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    meetingPoint: 'Dhanmondi, Dhaka',
    groupSummary: '2 Adults',
    roomAssignment: 'Ruilui Ridge Cottage #04',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Verified via SSLCommerz',
    email: 'nabila.karim@example.com',
    mobile: '+880 1819-442210',
    nidMasked: 'NID •••• 7319',
    bloodGroup: 'B+',
    registeredAt: '09 Dec 2026 · 19:05',
    emergencyContact: {
      name: 'Tariq Karim',
      relation: 'Brother',
      phone: '+880 1814-220011',
    },
    dietaryNotes: 'No shellfish / prawn allergy',
    medicalNotes: 'Mild motion sickness on winding roads',
    specialRequest: 'Front-row seat requested for mountain transfer.',
  },
  {
    id: 'trv-3',
    name: 'Arif Hossain',
    initials: 'AH',
    avatarTone: 'mint',
    bookingRef: 'TO-2616',
    passengerType: 'Adult',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    meetingPoint: 'Dhanmondi, Dhaka',
    groupSummary: '1 Adult (Solo)',
    roomAssignment: 'Meghpolli Eco Room #01',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Verified via SSLCommerz',
    email: 'arif.hossain@example.com',
    mobile: '+880 1911-678902',
    nidMasked: 'NID •••• 1054',
    bloodGroup: 'A+',
    registeredAt: '10 Dec 2026 · 10:40',
    emergencyContact: {
      name: 'Kamrul Hossain',
      relation: 'Father',
      phone: '+880 1715-309944',
    },
    dietaryNotes: 'No restrictions',
    medicalNotes: 'None reported',
    specialRequest: 'Bringing camera tripod; interested in sunrise Konglak walk.',
  },
  {
    id: 'trv-4',
    name: 'Mahi Ahmed',
    initials: 'MA',
    avatarTone: 'amber',
    bookingRef: 'TO-2615',
    passengerType: 'Child',
    tourTitle: 'Sajek, Slow & High',
    destination: 'Sajek',
    departureDate: '2026-12-18',
    endDate: '2026-12-20',
    meetingPoint: 'Dhanmondi, Dhaka',
    groupSummary: '2 Adults, 1 Child (Guardian: Sifat Rahman)',
    roomAssignment: 'Ruilui Ridge Cottage #02',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Verified via SSLCommerz',
    email: 'sifat.rahman@example.com',
    mobile: '+880 1712-345678',
    nidMasked: 'Birth Reg •••• 2208',
    bloodGroup: 'O+',
    registeredAt: '08 Dec 2026 · 14:22',
    emergencyContact: {
      name: 'Sifat Rahman',
      relation: 'Guardian (On tour)',
      phone: '+880 1712-345678',
    },
    dietaryNotes: 'Child-friendly mild food, warm milk in morning',
    medicalNotes: 'None reported',
    specialRequest: 'Travelling with guardian Sifat Rahman (#TO-2618).',
  },
];

// Backward-compatible tuple export for Staff Dashboard KPI counts
export const guests: Array<[string, string, string]> = travellerManifest.map(
  (item) => [item.name, item.bookingRef, item.passengerType],
);
