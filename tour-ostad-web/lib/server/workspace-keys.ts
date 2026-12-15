import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ObjectId, type Collection, type Db } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';

export type WorkspaceKeyRole = 'admin' | 'staff';

export type WorkspaceKeyHash = {
  algorithm: 'scrypt-v1';
  salt: string;
  digest: string;
};

export type WorkspaceKeyDocument = {
  role: WorkspaceKeyRole;
  keyHash: WorkspaceKeyHash;
  updatedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type WorkspaceKeyStatus = {
  configured: boolean;
  source: 'database' | 'environment' | 'none';
};

const DERIVED_KEY_LENGTH = 32;

function bytesFromHex(value: string): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(value.length / 2);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return result;
}

function toHex(value: ArrayLike<number>): string {
  return Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function collection(db: Db): Collection<WorkspaceKeyDocument> {
  return db.collection<WorkspaceKeyDocument>(COLLECTIONS.workspaceKeySettings);
}

function deriveKey(value: string, salt: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    scrypt(value, salt, DERIVED_KEY_LENGTH, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      const result = new Uint8Array(DERIVED_KEY_LENGTH);
      result.set(derivedKey);
      resolve(result);
    });
  });
}

export async function hashWorkspaceKey(value: string): Promise<WorkspaceKeyHash> {
  const salt = randomBytes(16).toString('hex');
  const digest = await deriveKey(value, bytesFromHex(salt));
  return {
    algorithm: 'scrypt-v1',
    salt,
    digest: toHex(digest),
  };
}

export async function verifyWorkspaceKey(
  value: string,
  stored: WorkspaceKeyHash,
): Promise<boolean> {
  if (
    !value ||
    stored.algorithm !== 'scrypt-v1' ||
    !/^[a-f\d]{32}$/i.test(stored.salt) ||
    !/^[a-f\d]{64}$/i.test(stored.digest)
  ) {
    return false;
  }
  const expected = bytesFromHex(stored.digest);
  const actual = await deriveKey(value, bytesFromHex(stored.salt));
  return timingSafeEqual(actual, expected);
}

export function getLegacyWorkspaceKey(role: WorkspaceKeyRole): string | null {
  const value = role === 'admin'
    ? process.env.ADMIN_WORKSPACE_KEY
    : process.env.STAFF_WORKSPACE_KEY;
  return value?.trim() || null;
}

export async function getWorkspaceKey(
  db: Db,
  role: WorkspaceKeyRole,
): Promise<WorkspaceKeyDocument | null> {
  return collection(db).findOne({ role });
}

export async function saveWorkspaceKey(
  db: Db,
  input: {
    role: WorkspaceKeyRole;
    value: string;
    updatedBy: ObjectId;
    now?: Date;
  },
): Promise<void> {
  const now = input.now ?? new Date();
  const keyHash = await hashWorkspaceKey(input.value);
  await collection(db).updateOne(
    { role: input.role },
    {
      $set: { keyHash, updatedBy: input.updatedBy, updatedAt: now },
      $setOnInsert: { role: input.role, createdAt: now },
    },
    { upsert: true },
  );
}

export async function getWorkspaceKeyStatus(
  db: Db,
  role: WorkspaceKeyRole,
): Promise<WorkspaceKeyStatus> {
  if (await getWorkspaceKey(db, role)) {
    return { configured: true, source: 'database' };
  }
  if (getLegacyWorkspaceKey(role)) {
    return { configured: true, source: 'environment' };
  }
  return { configured: false, source: 'none' };
}

export async function getWorkspaceKeyStatuses(db: Db): Promise<{
  admin: WorkspaceKeyStatus;
  staff: WorkspaceKeyStatus;
}> {
  const [admin, staff] = await Promise.all([
    getWorkspaceKeyStatus(db, 'admin'),
    getWorkspaceKeyStatus(db, 'staff'),
  ]);
  return { admin, staff };
}
