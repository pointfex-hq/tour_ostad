import { COLLECTIONS } from '../collection-names';
import { defineCollection, type CollectionDefinition } from '../collection-definition';
import {
  auditFields,
  dateField,
  enumString,
  objectIdField,
  optionalDateField,
  optionalString,
  requiredString,
} from '../schema-fields';

export const identityCollections: CollectionDefinition[] = [
  defineCollection(
    COLLECTIONS.users,
    {
      name: requiredString,
      email: requiredString,
      emailNormalized: requiredString,
      mobile: requiredString,
      mobileNormalized: requiredString,
      profession: optionalString,
      officeLocation: optionalString,
      bio: optionalString,
      avatarUrl: optionalString,
      passwordHash: optionalString,
      preferredLanguage: enumString(['en', 'bn']),
      status: enumString(['Unverified', 'Active', 'Blocked', 'Disabled']),
      emailVerifiedAt: optionalDateField,
      lastLoginAt: optionalDateField,
      passwordChangedAt: optionalDateField,
      ...auditFields,
    },
    ['name', 'email', 'emailNormalized', 'mobile', 'mobileNormalized', 'preferredLanguage', 'status', 'createdAt', 'updatedAt'],
    [
      { key: { emailNormalized: 1 }, name: 'uq_users_email_normalized', unique: true },
      { key: { mobileNormalized: 1 }, name: 'uq_users_mobile_normalized', unique: true },
      { key: { status: 1, createdAt: -1 }, name: 'ix_users_status_created_at' },
    ],
  ),
  defineCollection(
    COLLECTIONS.roles,
    {
      name: enumString(['Admin', 'TourManager', 'Guide', 'Staff', 'Customer']),
      description: optionalString,
      createdAt: dateField,
      updatedAt: dateField,
    },
    ['name', 'createdAt', 'updatedAt'],
    [{ key: { name: 1 }, name: 'uq_roles_name', unique: true }],
  ),
  defineCollection(
    COLLECTIONS.userRoles,
    {
      userId: objectIdField,
      roleId: objectIdField,
      assignedBy: objectIdField,
      createdAt: dateField,
    },
    ['userId', 'roleId', 'assignedBy', 'createdAt'],
    [
      { key: { userId: 1, roleId: 1 }, name: 'uq_user_roles_user_role', unique: true },
      { key: { roleId: 1, userId: 1 }, name: 'ix_user_roles_role_user' },
    ],
  ),
  defineCollection(
    COLLECTIONS.authTokens,
    {
      userId: { bsonType: ['objectId', 'null'] },
      bookingId: { bsonType: ['objectId', 'null'] },
      type: enumString(['EmailVerification', 'PasswordReset', 'PasswordResetOtp', 'Refresh', 'GuestLookup', 'StaffInvite']),
      tokenHash: requiredString,
      expiresAt: dateField,
      consumedAt: optionalDateField,
      revokedAt: optionalDateField,
      createdAt: dateField,
    },
    ['type', 'tokenHash', 'expiresAt', 'createdAt'],
    [
      { key: { tokenHash: 1 }, name: 'uq_auth_tokens_hash', unique: true },
      { key: { expiresAt: 1 }, name: 'ttl_auth_tokens_expires_at', expireAfterSeconds: 0 },
      { key: { userId: 1, type: 1, createdAt: -1 }, name: 'ix_auth_tokens_user_type_created' },
      { key: { bookingId: 1, type: 1, expiresAt: -1 }, name: 'ix_auth_tokens_booking_type_expiry' },
    ],
  ),
];
