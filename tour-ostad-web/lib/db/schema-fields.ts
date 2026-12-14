import type { Document } from 'mongodb';

export const objectIdField: Document = { bsonType: 'objectId' };
export const requiredString: Document = { bsonType: 'string', minLength: 1 };
export const optionalString: Document = { bsonType: ['string', 'null'] };
export const booleanField: Document = { bsonType: 'bool' };
export const dateField: Document = { bsonType: 'date' };
export const optionalDateField: Document = { bsonType: ['date', 'null'] };
export const nonNegativeInteger: Document = {
  bsonType: ['int', 'long'],
  minimum: 0,
};
export const positiveInteger: Document = {
  bsonType: ['int', 'long'],
  minimum: 1,
};
export const nonNegativeMoney: Document = {
  bsonType: ['int', 'long', 'decimal'],
  minimum: 0,
  description: 'Exact BDT amount; double values are intentionally rejected.',
};

export function enumString(values: readonly string[]): Document {
  return { bsonType: 'string', enum: [...values] };
}

export function arrayOf(items: Document, minItems = 0): Document {
  return { bsonType: 'array', items, minItems };
}

export const auditFields: Document = {
  createdAt: dateField,
  updatedAt: dateField,
};

export const moneyObject: Document = {
  bsonType: 'object',
  required: ['amount', 'currency'],
  properties: {
    amount: nonNegativeMoney,
    currency: enumString(['BDT']),
  },
};
