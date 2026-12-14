import { Tour, User, Booking } from './types';

const media = (url: string, alt: string) => ({ url, alt });

export const tours: Tour[] = [
  {
    id: 'pkg-sajek', slug: 'sajek-slow-high', title: 'Sajek, Slow & High', destination: 'Sajek', durationDays: 3,
    difficulty: 'easy', tag: 'Most loved', description: 'Clouds, quiet trails, and a little more time to take it all in.',
    startingPrice: { amount: 8900, currency: 'BDT' }, coverImage: media('/assets/sajek-card.png', 'Green Sajek hills at sunrise'),
    departures: [{ id: 'dep-sajek-18', date: '2026-12-18', endDate: '2026-12-20', meetingPoint: 'Dhanmondi, Dhaka', capacity: 12, seatsLeft: 4, availability: 'available', prices: { adult: 8900, child: 6900, infant: 0 } }],
    itinerary: [{ day: 'DAY 01', title: 'Arrive softly', body: 'Meet the crew, settle in, and watch the landscape change.' }, { day: 'DAY 02', title: 'Go a little further', body: 'A guided trail, an unhurried afternoon, and a sunset without a filter.' }, { day: 'DAY 03', title: 'Take the long way home', body: 'One last walk, one last cup of tea, and a pocket full of stories.' }],
    inclusions: ['Transport from Dhaka', 'Accommodation', 'Breakfast and dinner', 'Local guide'], exclusions: ['Personal shopping', 'Travel insurance']
  },
  {
    id: 'pkg-saint-martin', slug: 'saint-martin-blue', title: 'Saint Martin Blue', destination: 'Saint Martin', durationDays: 3,
    difficulty: 'easy', tag: 'Beach days', description: 'Salt air, clear water, and slow afternoons at the edge of the map.',
    startingPrice: { amount: 11900, currency: 'BDT' }, coverImage: media('/assets/saint-martin-card.png', 'Saint Martin beach and boat'),
    departures: [{ id: 'dep-saint-21', date: '2026-12-21', endDate: '2026-12-23', meetingPoint: 'Kolatoli, Cox\'s Bazar', capacity: 20, seatsLeft: 4, availability: 'limited', prices: { adult: 11900, child: 8900, infant: 0 } }],
    itinerary: [{ day: 'DAY 01', title: 'Meet the sea', body: 'Arrive on the island, check in, and walk the western shore.' }, { day: 'DAY 02', title: 'Blue all day', body: 'Boat time, coral views, and a sunset seafood dinner.' }, { day: 'DAY 03', title: 'One last tide', body: 'A quiet breakfast before the long way home.' }],
    inclusions: ['Ferry tickets', 'Island accommodation', 'Breakfast', 'Island transfers'], exclusions: ['Lunch and dinner', 'Personal expenses']
  },
  {
    id: 'pkg-sylhet', slug: 'sylhet-tea-trails', title: 'Sylhet Tea Trails', destination: 'Sylhet', durationDays: 2,
    difficulty: 'moderate', tag: 'Fresh pick', description: 'Tea gardens, river bends, and the greenest kind of reset.',
    startingPrice: { amount: 6700, currency: 'BDT' }, coverImage: media('/assets/sylhet-card.png', 'Sylhet tea garden'),
    departures: [{ id: 'dep-sylhet-24', date: '2026-12-24', endDate: '2026-12-25', meetingPoint: 'Kamalapur, Dhaka', capacity: 12, seatsLeft: 8, availability: 'available', prices: { adult: 6700, child: 5200, infant: 0 } }],
    itinerary: [{ day: 'DAY 01', title: 'Into the green', body: 'A gentle ride north, tea garden walks, and a local lunch.' }, { day: 'DAY 02', title: 'River light', body: 'Morning by the water and a relaxed return to Dhaka.' }],
    inclusions: ['AC transport', 'Guesthouse', 'Breakfast', 'Tea garden guide'], exclusions: ['Lunch', 'Personal expenses']
  }
];

export const demoUser: User = { id: 'usr-sifat', name: 'Sifat Rahman', email: 'sifat@example.com', mobile: '+8801712345678', role: 'Customer' };
export const demoBooking: Booking = { id: 'bkg-2618', reference: 'TO-2618', tour: tours[0], departure: tours[0].departures[0], status: 'Pending', paymentStatus: 'Pending', participants: { adult: 2, child: 1, infant: 0 }, total: { amount: 26700, currency: 'BDT' }, holdExpiresAt: '2026-12-18T06:45:00+06:00' };
