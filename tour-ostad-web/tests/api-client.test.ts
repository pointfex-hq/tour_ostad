import assert from 'node:assert/strict';
import test from 'node:test';
import { api, apiFetch, type ApiError } from '../lib/api-client';

test('refreshes an expired session and retries the multipart upload once', async () => {
  const originalFetch = globalThis.fetch;
  const requests: string[] = [];
  let uploadAttempts = 0;
  globalThis.fetch = async (input) => {
    const url = String(input);
    requests.push(url);
    if (url === '/api/v1/auth/refresh') {
      return Response.json({ data: { authenticated: true } });
    }
    if (url === '/api/v1/admin/media') {
      uploadAttempts += 1;
      if (uploadAttempts === 1) {
        return Response.json(
          { error: { code: 'UNAUTHORIZED', message: 'A valid session is required.' } },
          { status: 401 },
        );
      }
      return Response.json({ data: { id: 'media-123' } });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  const formData = new FormData();
  formData.set('file', new Blob(['image']), 'cover.png');

  try {
    const result = await apiFetch<{ id: string }>('/admin/media', {
      method: 'POST',
      body: formData,
      refreshSessionOnUnauthorized: true,
    });

    assert.deepEqual(result, { id: 'media-123' });
    assert.deepEqual(requests, [
      '/api/v1/admin/media',
      '/api/v1/auth/refresh',
      '/api/v1/admin/media',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('preserves the unauthorized response when the refresh session is invalid', async () => {
  const originalFetch = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requests.push(url);
    return Response.json(
      { error: { code: 'UNAUTHORIZED', message: 'A valid session is required.' } },
      { status: 401 },
    );
  };

  try {
    await assert.rejects(
      apiFetch('/admin/media', {
        method: 'POST',
        body: new FormData(),
        refreshSessionOnUnauthorized: true,
      }),
      (error: unknown) =>
        error instanceof Object &&
        'error' in error &&
        (error as ApiError).error.message === 'A valid session is required.',
    );
    assert.deepEqual(requests, ['/api/v1/admin/media', '/api/v1/auth/refresh']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('submits traveller details with the seat hold idempotency key before payment', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return Response.json({ data: { bookingId: 'booking-id', submittedAt: '2026-12-23T10:00:00.000Z' } });
  };

  try {
    await api.submitBooking(
      'booking-id',
      [{ name: 'Adult One', type: 'adult' }],
      'hold-idempotency-key',
    );

    assert.equal(requestUrl, '/api/v1/bookings/booking-id/submit');
    assert.equal(new Headers(requestInit?.headers).get('Idempotency-Key'), 'hold-idempotency-key');
    assert.equal(requestInit?.method, 'POST');
    assert.deepEqual(JSON.parse(String(requestInit?.body)), {
      participantDetails: [{ name: 'Adult One', type: 'adult' }],
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('creates a hold using the server response contract and a stable request key', async () => {
  const originalFetch = globalThis.fetch;
  let requestInit: RequestInit | undefined;
  globalThis.fetch = async (_input, init) => {
    requestInit = init;
    return Response.json({
      data: {
        bookingId: '0123456789abcdef01234567',
        reference: 'TO-2026-01234567',
        status: 'Pending',
        hold: {
          status: 'Active',
          expiresAt: '2026-12-23T10:15:00.000Z',
          secondsRemaining: 900,
        },
        price: { subtotal: 1000, discount: 0, serviceFee: 0, total: 1000, currency: 'BDT' },
      },
    });
  };

  try {
    const result = await api.createHold({ departureId: 'departure-id' }, 'hold-idempotency-key');
    assert.equal(result.bookingId, '0123456789abcdef01234567');
    assert.equal(result.hold.expiresAt, '2026-12-23T10:15:00.000Z');
    assert.equal(result.price.total, 1000);
    assert.equal(new Headers(requestInit?.headers).get('Idempotency-Key'), 'hold-idempotency-key');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
