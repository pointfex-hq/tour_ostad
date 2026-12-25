import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { config, middleware } from '../middleware';

test('allows guests to open checkout without a session cookie', () => {
  const response = middleware(new NextRequest('http://localhost:3000/checkout/0123456789abcdef01234567'));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-middleware-next'), '1');
  assert.equal(config.matcher.some((pattern) => pattern.includes('/checkout/')), false);
});
