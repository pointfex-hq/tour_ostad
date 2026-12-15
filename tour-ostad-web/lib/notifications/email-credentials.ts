import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export type EncryptedEmailCredential = {
  algorithm: 'aes-256-gcm';
  iv: string;
  ciphertext: string;
  tag: string;
  keyVersion: 1;
};

function ownedBytes(value: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) result[index] = value[index];
  return result;
}

function concatenateBytes(...values: ArrayLike<number>[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(values.reduce((length, value) => length + value.length, 0));
  let offset = 0;
  for (const value of values) {
    result.set(ownedBytes(value), offset);
    offset += value.length;
  }
  return result;
}

function base64(value: ArrayLike<number>): string {
  return Buffer.from(Array.from(value)).toString('base64');
}

const CREDENTIAL_CONTEXT = ownedBytes(new TextEncoder().encode('tour-ostad:email-settings:v1'));

export function parseEmailCredentialEncryptionKey(value: string | null | undefined): Uint8Array<ArrayBuffer> | null {
  if (!value || !/^[a-f\d]{64}$/i.test(value)) return null;
  return ownedBytes(Buffer.from(value, 'hex'));
}

export function encryptEmailCredential(value: string, key: Uint8Array<ArrayBuffer>): EncryptedEmailCredential {
  if (key.length !== 32) throw new Error('Email credential encryption requires a 32-byte key.');
  const iv = ownedBytes(randomBytes(12));
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(CREDENTIAL_CONTEXT);
  const ciphertext = concatenateBytes(cipher.update(value, 'utf8'), cipher.final());
  return {
    algorithm: 'aes-256-gcm',
    iv: base64(iv),
    ciphertext: base64(ciphertext),
    tag: base64(cipher.getAuthTag()),
    keyVersion: 1,
  };
}

export function decryptEmailCredential(
  encrypted: EncryptedEmailCredential,
  key: Uint8Array<ArrayBuffer>,
): string {
  if (key.length !== 32 || encrypted.algorithm !== 'aes-256-gcm' || encrypted.keyVersion !== 1) {
    throw new Error('Email credential encryption configuration is invalid.');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, ownedBytes(Buffer.from(encrypted.iv, 'base64')));
  decipher.setAAD(CREDENTIAL_CONTEXT);
  decipher.setAuthTag(ownedBytes(Buffer.from(encrypted.tag, 'base64')));
  return new TextDecoder().decode(concatenateBytes(
    decipher.update(ownedBytes(Buffer.from(encrypted.ciphertext, 'base64'))),
    decipher.final(),
  ));
}
