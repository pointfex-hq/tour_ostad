import { MongoServerError, ObjectId, type Document, type Filter } from 'mongodb';
import { z } from 'zod';
import { requireCurrentAdminPassword, sessionActor } from '@/lib/server/admin-actor';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { parseJsonBody } from '@/lib/server/validate';

const profile = z.object({
  currentPassword: z.string().max(128).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  mobile: z.string().trim().regex(/^(?:\+?88)?01[3-9]\d{8}$/).optional(),
  preferredLanguage: z.enum(['en', 'bn']).optional(),
  profession: z.string().trim().max(120).optional(),
  officeLocation: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(1200).optional(),
  city: z.string().trim().max(160).optional(),
  dateOfBirth: z.string().trim().max(10).optional(),
  bloodGroup: z.string().trim().max(12).optional(),
  nidMasked: z.string().trim().max(40).optional(),
  emergencyName: z.string().trim().max(120).optional(),
  emergencyRelation: z.string().trim().max(80).optional(),
  emergencyPhone: z.string().trim().max(24).optional(),
  dietaryPreference: z.string().trim().max(300).optional(),
  seatPreference: z.string().trim().max(80).optional(),
  medicalNotes: z.string().trim().max(1200).optional(),
  emailReceipts: z.boolean().optional(),
  tripReminders: z.boolean().optional(),
  promoUpdates: z.boolean().optional(),
  avatarUrl: z.string().max(800_000).refine(
    value => value === '' || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value),
    'Profile photo must be a supported image.',
  ).optional(),
})
  .strict().refine(data => Object.keys(data).some(key => key !== 'currentPassword'));

const handle = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  const db = await getDatabase();
  const users = db.collection(COLLECTIONS.users);
  const filter = { _id: new ObjectId(actor.id), status: 'Active' };
  const projection = {
    name: 1,
    email: 1,
    mobile: 1,
    preferredLanguage: 1,
    profession: 1,
    officeLocation: 1,
    bio: 1,
    avatarUrl: 1,
    city: 1,
    dateOfBirth: 1,
    bloodGroup: 1,
    nidMasked: 1,
    emergencyName: 1,
    emergencyRelation: 1,
    emergencyPhone: 1,
    dietaryPreference: 1,
    seatPreference: 1,
    medicalNotes: 1,
    emailReceipts: 1,
    tripReminders: 1,
    promoUpdates: 1,
    createdAt: 1,
    passwordChangedAt: 1,
  };
  let user;
  if (request.method === 'PATCH') {
    const input = await parseJsonBody(request, profile);
    const { currentPassword, ...profileFields } = input;
    let updateFilter: Filter<Document> = filter;
    if (actor.roles.includes('Admin')) {
      const currentPasswordHash = await requireCurrentAdminPassword(db, actor.id, currentPassword ?? '');
      updateFilter = { ...filter, passwordHash: currentPasswordHash };
    }
    const mobile = profileFields.mobile && '+88' + profileFields.mobile.slice(-11);
    try {
      user = await users.findOneAndUpdate(updateFilter, { $set: { ...profileFields, ...(mobile && { mobile, mobileNormalized: mobile }),
        updatedAt: new Date() } }, { projection, returnDocument: 'after' });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) throw new ApiError('CONFLICT', 'Mobile already registered.');
      throw error;
    }
  } else user = await users.findOne(filter, { projection });
  if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
  const { _id, ...fields } = user;
  return ok({ id: _id, ...fields, role: ['Admin', 'TourManager', 'Guide', 'Staff', 'Customer'].find(r => actor.roles.includes(r)) }, { requestId });
});

export const GET = handle;
export const PATCH = handle;
