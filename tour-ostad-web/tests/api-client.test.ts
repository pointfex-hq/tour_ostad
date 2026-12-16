import assert from 'node:assert/strict';
import test from 'node:test';
import { apiFetch, type ApiError } from '../lib/api-client';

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
