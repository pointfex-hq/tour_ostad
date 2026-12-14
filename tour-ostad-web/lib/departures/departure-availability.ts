export type DepartureAvailability = 'available' | 'limited' | 'sold_out' | 'not_open';

export function deriveDepartureAvailability(input: {
  status: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  bookingOpensAt: Date | null;
  bookingClosesAt: Date | null;
  now: Date;
}): { availableSeats: number; availability: DepartureAvailability } {
  const availableSeats = Math.max(0, input.capacity - input.confirmedSeats - input.heldSeats);
  const isOpen =
    (input.status === 'Published' || input.status === 'Scheduled') &&
    (!input.bookingOpensAt || input.bookingOpensAt <= input.now) &&
    (!input.bookingClosesAt || input.bookingClosesAt >= input.now);
  if (!isOpen) return { availableSeats, availability: 'not_open' };
  if (availableSeats === 0) return { availableSeats, availability: 'sold_out' };
  const limitedAt = Math.max(3, Math.ceil(input.capacity * 0.2));
  return { availableSeats, availability: availableSeats <= limitedAt ? 'limited' : 'available' };
}
