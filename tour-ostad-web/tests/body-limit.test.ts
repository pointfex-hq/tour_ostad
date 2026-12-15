import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { parseJsonBody } from '../lib/server/validate';

const body = JSON.stringify('ঢাকা');
const size = Buffer.byteLength(body);
const request = (headers?: HeadersInit) => new Request('http://localhost', { method: 'POST', body, headers });

test('accepts JSON at the byte limit without a declared length', async () => {
  assert.equal(await parseJsonBody(request(), z.string(), size), 'ঢাকা');
});

test('enforces actual bytes with absent or understated length', async () => {
  for (const headers of [undefined, { 'content-length': '1' }]) {
    await assert.rejects(parseJsonBody(request(headers), z.string(), size - 1), { status: 422 });
  }
});
