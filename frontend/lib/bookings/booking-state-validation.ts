import { z } from 'zod';

export const bookingStatuses = ['Pending', 'Confirmed', 'Cancelled', 'Completed', 'Rejected'] as const;
export type BookingStatus = (typeof bookingStatuses)[number];
export type BookingTransitionAction = 'approve' | 'reject' | 'cancel' | 'complete';

const reason = z.string().trim().min(5).max(500);

export const bookingApprovalSchema = z.object({ reason: reason.optional() }).strict();
export const bookingRejectionSchema = z.object({ reason }).strict();

const targets: Record<BookingTransitionAction, BookingStatus> = {
  approve: 'Confirmed',
  reject: 'Rejected',
  cancel: 'Cancelled',
  complete: 'Completed',
};

const allowed: Record<BookingStatus, readonly BookingStatus[]> = {
  Pending: ['Confirmed', 'Cancelled', 'Rejected'],
  Confirmed: ['Cancelled', 'Completed'],
  Cancelled: [],
  Completed: [],
  Rejected: [],
};

export function bookingTransitionTarget(action: BookingTransitionAction): BookingStatus {
  return targets[action];
}

export function canTransitionBooking(previous: BookingStatus, next: BookingStatus): boolean {
  return allowed[previous].includes(next);
}

export function paymentCanConfirmBooking(payment: { status: string; paymentType: string }): boolean {
  return payment.status === 'Verified' && (payment.paymentType === 'Full' || payment.paymentType === 'Advance');
}

export type BookingApprovalInput = z.infer<typeof bookingApprovalSchema>;
export type BookingRejectionInput = z.infer<typeof bookingRejectionSchema>;
