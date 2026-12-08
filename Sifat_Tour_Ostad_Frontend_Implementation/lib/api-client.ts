import { Booking, Tour, User } from './types';
import { demoBooking, demoUser, tours } from './mock-data';

export type ApiError = { error: { code: string; message: string; fields?: Record<string, string>; correlationId?: string } };
export type ApiOptions = RequestInit & { idempotencyKey?: string };

const useMock = process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false';

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (useMock) return mockRequest<T>(path, options);
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
  const response = await fetch(`/api/v1${path}`, { ...options, headers, credentials: 'include' });
  const body = await response.json();
  if (!response.ok) throw body as ApiError;
  return (body.data ?? body) as T;
}

async function mockRequest<T>(path: string, options: ApiOptions): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 120));
  if (path === '/home') return { featuredPackages: tours, upcomingDepartures: tours.flatMap((t) => t.departures) } as T;
  if (path.startsWith('/packages/')) return tours.find((tour) => tour.slug === path.split('/').pop()) as T;
  if (path === '/packages') return tours as T;
  if (path === '/me') return demoUser as T;
  if (path === '/bookings') return [demoBooking] as T;
  if (path === '/bookings/holds' && options.method === 'POST') return { ...demoBooking, holdExpiresAt: new Date(Date.now() + 900000).toISOString() } as T;
  if (path.includes('/payments/init')) return { paymentId: 'pay-demo', tranId: 'TO-2618-DEMO', amount: demoBooking.total.amount, gatewayUrl: '#payment-demo' } as T;
  return {} as T;
}

export const api = {
  home: () => apiFetch<{ featuredPackages: Tour[]; upcomingDepartures: unknown[] }>('/home'),
  packages: () => apiFetch<Tour[]>('/packages'),
  packageBySlug: (slug: string) => apiFetch<Tour>(`/packages/${slug}`),
  me: () => apiFetch<User>('/me'),
  bookings: () => apiFetch<Booking[]>('/bookings'),
  createHold: (payload: unknown) => apiFetch<Booking>('/bookings/holds', { method: 'POST', body: JSON.stringify(payload), idempotencyKey: crypto.randomUUID() }),
  initPayment: (bookingId: string, paymentType: 'Full' | 'Advance' | 'Balance') => apiFetch<{ paymentId: string; tranId: string; amount: number; gatewayUrl: string }>('/payments/init', { method: 'POST', body: JSON.stringify({ bookingId, paymentType }), idempotencyKey: crypto.randomUUID() })
};
