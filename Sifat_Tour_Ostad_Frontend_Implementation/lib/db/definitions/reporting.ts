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

export const reportingCollections: CollectionDefinition[] = [
  defineCollection(
    COLLECTIONS.auditEvents,
    {
      actorId: { bsonType: ['objectId', 'null'] },
      actorRole: optionalString,
      action: requiredString,
      targetType: requiredString,
      targetId: optionalString,
      departureId: { bsonType: ['objectId', 'null'] },
      outcome: enumString(['Success', 'Denied', 'Failed']),
      reason: optionalString,
      correlationId: requiredString,
      metadata: { bsonType: ['object', 'null'] },
      createdAt: dateField,
    },
    ['action', 'targetType', 'outcome', 'correlationId', 'createdAt'],
    [
      { key: { targetType: 1, targetId: 1, createdAt: -1 }, name: 'ix_audit_target_created' },
      { key: { actorId: 1, createdAt: -1 }, name: 'ix_audit_actor_created' },
      { key: { correlationId: 1 }, name: 'ix_audit_correlation' },
      { key: { outcome: 1, createdAt: -1 }, name: 'ix_audit_outcome_created' },
    ],
  ),
  defineCollection(
    COLLECTIONS.reportExports,
    {
      requestedBy: objectIdField,
      reportType: enumString(['Bookings', 'Revenue', 'Packages', 'Operations', 'Payments']),
      format: enumString(['PDF', 'XLSX']),
      status: enumString(['Queued', 'Processing', 'Ready', 'Failed']),
      filters: { bsonType: 'object' },
      mediaAssetId: { bsonType: ['objectId', 'null'] },
      failureReason: optionalString,
      expiresAt: optionalDateField,
      ...auditFields,
    },
    ['requestedBy', 'reportType', 'format', 'status', 'filters', 'createdAt', 'updatedAt'],
    [
      { key: { requestedBy: 1, createdAt: -1 }, name: 'ix_report_exports_requester_created' },
      { key: { status: 1, createdAt: 1 }, name: 'ix_report_exports_status_created' },
    ],
  ),
];
