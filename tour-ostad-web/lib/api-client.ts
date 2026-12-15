import { Booking, Tour, User } from './types';
import { demoBooking, demoUser, tours } from './mock-data';
import { USE_MOCK_API } from './runtime-mode';

export type ApiError = { error: { code: string; message: string; fields?: Record<string, string>; correlationId?: string } };
export type ApiOptions = RequestInit & {
  idempotencyKey?: string;
  forceLive?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { forceLive = false, idempotencyKey, ...requestOptions } = options;
  if (USE_MOCK_API && !forceLive) return mockRequest<T>(path, options);
  const headers = new Headers(requestOptions.headers);
  headers.set('Content-Type', 'application/json');
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
  const response = await fetch(`/api/v1${path}`, { ...requestOptions, headers, credentials: 'include' });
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
  if (path === '/bookings/holds' && options.method === 'POST') return { ...demoBooking, holdExpiresAt: new Date(Date.now() + 900000).toISOString() } as T;
  return {} as T;
}

export const api = {
  home: () => apiFetch<{ featuredPackages: Tour[]; upcomingDepartures: unknown[] }>('/home'),
  packages: () => apiFetch<Tour[]>('/packages'),
  packageBySlug: (slug: string) => apiFetch<Tour>(`/packages/${slug}`),
  me: () => apiFetch<User>('/me'),
  bookings: () => apiFetch<Booking[]>('/bookings'),
  createHold: (payload: unknown) => apiFetch<Booking>('/bookings/holds', { method: 'POST', body: JSON.stringify(payload), idempotencyKey: crypto.randomUUID() }),
  initPayment: (bookingId: string, paymentType: 'Full') => apiFetch<{ paymentId: string; tranId: string; amount: number; gatewayUrl: string }>('/payments/init', { method: 'POST', body: JSON.stringify({ bookingId, paymentType }), idempotencyKey: crypto.randomUUID(), forceLive: true })
};
