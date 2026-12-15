import assert from 'node:assert/strict';
import test from 'node:test';
import { initiateSslCommerzCheckout, validateSslCommerzTransaction } from '../lib/payments/sslcommerz-client';

test('starts sandbox checkout using the hosted gateway and trusts only its HTTPS URL', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body);
    return Response.json({
      status: 'SUCCESS',
      GatewayPageURL: 'https://sandbox.sslcommerz.com/gwprocess/v4/test',
    });
  };
  try {
    const url = await initiateSslCommerzCheckout('Sandbox', new URLSearchParams({ tran_id: 'TO123' }));
    assert.equal(url, 'https://sandbox.sslcommerz.com/gwprocess/v4/test');
    assert.equal(requestUrl, 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php');
    assert.match(requestBody, /tran_id=TO123/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects a gateway redirect to an untrusted host', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    status: 'SUCCESS',
    GatewayPageURL: 'https://attacker.example/checkout',
  });
  try {
    await assert.rejects(
      initiateSslCommerzCheckout('Live', new URLSearchParams()),
      /untrusted checkout URL/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('validates provider transactions through the selected environment endpoint', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return Response.json({ status: 'VALID', tran_id: 'TO123' });
  };
  try {
    const result = await validateSslCommerzTransaction('Sandbox', {
      valId: 'VAL123',
      storeId: 'sandbox-store',
      storePassword: 'server-only-password',
    });
    const url = new URL(requestUrl);
    assert.equal(url.origin, 'https://sandbox.sslcommerz.com');
    assert.equal(url.pathname, '/validator/api/validationserverAPI.php');
    assert.equal(url.searchParams.get('val_id'), 'VAL123');
    assert.equal(url.searchParams.get('store_id'), 'sandbox-store');
    assert.equal(url.searchParams.get('store_passwd'), 'server-only-password');
    assert.equal(result.status, 'VALID');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not expose provider request details when SSLCommerz is unreachable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('request URL contains store_passwd=private-value');
  };
  try {
    await assert.rejects(
      validateSslCommerzTransaction('Live', {
        valId: 'VAL123',
        storeId: 'live-store',
        storePassword: 'private-value',
      }),
      (error: unknown) => error instanceof Error && !error.message.includes('private-value'),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
