import assert from 'node:assert/strict';
import test from 'node:test';
import { hashWorkspaceKey, verifyWorkspaceKey } from '../lib/server/workspace-keys';

test('stores workspace keys as salted hashes and verifies the matching value', async () => {
  const key = 'a-manually-chosen-workspace-key-with-enough-length';
  const first = await hashWorkspaceKey(key);
  const second = await hashWorkspaceKey(key);

  assert.equal(first.algorithm, 'scrypt-v1');
  assert.notEqual(first.digest, key);
  assert.notEqual(first.salt, second.salt);
  assert.equal(await verifyWorkspaceKey(key, first), true);
  assert.equal(await verifyWorkspaceKey('a different key', first), false);
});

test('rejects malformed stored workspace-key hashes', async () => {
  assert.equal(
    await verifyWorkspaceKey('some key', {
      algorithm: 'scrypt-v1',
      salt: 'bad',
      digest: 'bad',
    }),
    false,
  );
});
