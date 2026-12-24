import { Booking, BookingStatus, PublicCatalogPackage, Tour, User } from './types';
import { demoBooking, demoUser, tours } from './mock-data';
import { USE_MOCK_API } from './runtime-mode';
import type { AccountBookingRecord, AccountPaymentRecord, AccountProfileRecord } from './user-account';

export type ApiError = { error: { code: string; message: string; fields?: Record<string, string>; correlationId?: string } };
export type SeatHoldResult = {
  bookingId: string;
  reference: string;
  status: BookingStatus;
  hold: { status: string; expiresAt: string; secondsRemaining: number };
  price: { subtotal: number; discount: number; serviceFee: number; total: number; currency: 'BDT' };
};
export type BookingParticipantInput = {
  name: string;
  type: 'adult' | 'child' | 'infant';
  mobile?: string | null;
  emergencyContact?: { name: string; mobile: string } | null;
};
export type ApiOptions = RequestInit & {
  idempotencyKey?: string;
  forceLive?: boolean;
  refreshSessionOnUnauthorized?: boolean;
};

let sessionRefreshPromise: Promise<boolean> | null = null;
let sessionRefreshGeneration = 0;

function refreshSession(): Promise<boolean> {
  if (!sessionRefreshPromise) {
    sessionRefreshPromise = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    })
      .then((response) => {
        if (response.ok) sessionRefreshGeneration += 1;
        return response.ok;
      })
      .finally(() => {
        sessionRefreshPromise = null;
      });
  }
  return sessionRefreshPromise;
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const {
    forceLive = false,
    idempotencyKey,
    refreshSessionOnUnauthorized = false,
    ...requestOptions
  } = options;
  if (USE_MOCK_API && !forceLive) return mockRequest<T>(path, options);
  const headers = new Headers(requestOptions.headers);
  if (typeof FormData !== 'undefined' && requestOptions.body instanceof FormData) {
    headers.delete('Content-Type');
  } else {
    headers.set('Content-Type', 'application/json');
  }
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
  const generation = sessionRefreshGeneration;
  const fetchRequest = () =>
    fetch(`/api/v1${path}`, { ...requestOptions, headers, credentials: 'include' });
  let response = await fetchRequest();
  if (refreshSessionOnUnauthorized && response.status === 401 && !requestOptions.signal?.aborted) {
    const refreshed =
      generation !== sessionRefreshGeneration || (await refreshSession());
    if (refreshed) response = await fetchRequest();
  }
  const responseText = await response.text();
  if (!responseText) {
    throw {
      error: {
        code: 'EMPTY_RESPONSE',
        message: `The server returned an empty response (HTTP ${response.status}).`,
      },
    } satisfies ApiError;
  }

  let body: unknown;
  try {
    body = JSON.parse(responseText);
  } catch {
    throw {
      error: {
        code: 'INVALID_RESPONSE',
        message: `The server returned an invalid response (HTTP ${response.status}).`,
      },
    } satisfies ApiError;
  }

  if (!response.ok) {
    if (body && typeof body === 'object' && 'error' in body) throw body as ApiError;
    throw {
      error: {
        code: 'HTTP_ERROR',
        message: `The server request failed (HTTP ${response.status}).`,
      },
    } satisfies ApiError;
  }

  if (!body || typeof body !== 'object') {
    throw {
      error: {
        code: 'INVALID_RESPONSE',
        message: `The server returned an unexpected response (HTTP ${response.status}).`,
      },
    } satisfies ApiError;
  }
  return (('data' in body ? body.data : body) as T);
}

async function mockRequest<T>(path: string, options: ApiOptions): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 120));
  if (path === '/home') return { featuredPackages: tours, upcomingDepartures: tours.flatMap((t) => t.departures) } as T;
  if (path.startsWith('/packages/')) return tours.find((tour) => tour.slug === path.split('/').pop()) as T;
  if (path === '/packages') return tours as T;
  if (path === '/me') return demoUser as T;
  if (path === '/bookings') return [demoBooking] as T;
  if (path === '/bookings/holds' && options.method === 'POST') {
    const expiresAt = new Date(Date.now() + 900000).toISOString();
    return {
      bookingId: '000000000000000000002618',
      reference: demoBooking.reference,
      status: 'Pending',
      hold: { status: 'Active', expiresAt, secondsRemaining: 900 },
      price: {
        subtotal: demoBooking.total.amount,
        discount: 0,
        serviceFee: 0,
        total: demoBooking.total.amount,
        currency: 'BDT',
      },
    } as T;
  }
  return {} as T;
}

export const api = {
  home: () => apiFetch<{ featuredPackages: Tour[]; upcomingDepartures: unknown[] }>('/home'),
  packages: () => apiFetch<Tour[]>('/packages'),
  publicCatalogPackages: () => apiFetch<PublicCatalogPackage[]>('/packages?pageSize=100'),
  packageBySlug: (slug: string) => apiFetch<Tour>(`/packages/${slug}`),
  me: () => apiFetch<User>('/me'),
  bookings: () => apiFetch<Booking[]>('/bookings'),
  accountBookings: () => apiFetch<AccountBookingRecord[]>('/bookings', { refreshSessionOnUnauthorized: true }),
  accountPayments: () => apiFetch<AccountPaymentRecord[]>('/payments', { refreshSessionOnUnauthorized: true }),
  accountProfile: () => apiFetch<AccountProfileRecord>('/me', { refreshSessionOnUnauthorized: true }),
  updateAccountProfile: (payload: Record<string, unknown>) => apiFetch<AccountProfileRecord>('/me', { method: 'PATCH', body: JSON.stringify(payload), refreshSessionOnUnauthorized: true }),
  updateAccountPassword: (currentPassword: string, newPassword: string) => apiFetch<{ changed: true }>('/me/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }), refreshSessionOnUnauthorized: true }),
  savedTours: () => apiFetch<string[]>('/me/saved-tours', { refreshSessionOnUnauthorized: true }),
  updateSavedTour: (slug: string, saved: boolean) => apiFetch<string[]>('/me/saved-tours', { method: 'PATCH', body: JSON.stringify({ slug, saved }), refreshSessionOnUnauthorized: true }),
  createHold: (payload: unknown, idempotencyKey: string) => apiFetch<SeatHoldResult>('/bookings/holds', { method: 'POST', body: JSON.stringify(payload), idempotencyKey }),
  submitBooking: (bookingId: string, participantDetails: BookingParticipantInput[], idempotencyKey: string) =>
    apiFetch(`/bookings/${bookingId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ participantDetails }),
      idempotencyKey,
      forceLive: true,
    }),
  initPayment: (bookingId: string, paymentType: 'Full') => apiFetch<{ paymentId: string; tranId: string; amount: number; gatewayUrl: string }>('/payments/init', { method: 'POST', body: JSON.stringify({ bookingId, paymentType }), idempotencyKey: crypto.randomUUID(), forceLive: true })
};
