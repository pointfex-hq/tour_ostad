import { workspaceAccess } from '@/lib/server/workspace-access';
import { getDatabase } from '@/lib/db/get-database';
import { ok, fail, ApiError, correlationId } from '@/lib/server/api-envelope';
import { z } from 'zod';
async function handle(request: Request) {
  try {
    await workspaceAccess(request, 'staff');
    const db = await getDatabase();
    const incidents = db.collection('incidents');
    if (request.method === 'POST') {
      if (Number(request.headers.get('content-length')) > 3200000)
        throw new ApiError('VALIDATION_ERROR', 'Attachment too large.');
      const data = await request.formData();
      const parsed = z
        .object({
          title: z.string().trim().min(1).max(200),
          details: z.string().trim().min(1).max(5000),
          severity: z.enum(['Normal', 'High', 'Critical']),
        })
        .safeParse(Object.fromEntries(data));
      if (!parsed.success)
        throw new ApiError(
          'VALIDATION_ERROR',
          'Check the title, severity and details.',
        );
      const file = data.get('photo');
      let photo = null;
      if (file instanceof File && file.size) {
        if (
          file.size > 3145728 ||
          !['image/jpeg', 'image/png'].includes(file.type)
        )
          throw new ApiError(
            'VALIDATION_ERROR',
            'Choose a JPEG or PNG up to 3 MB.',
          );
        photo = {
          type: file.type,
          bytes: Buffer.from(await file.arrayBuffer()),
        };
      }
      await incidents.insertOne({
        ...parsed.data,
        photo,
        status: 'Open',
        createdAt: new Date(),
        updatedAt: new Date(),
        source: 'staff-workspace',
      });
    }
    return ok(
      await incidents
        .find(
          { source: 'staff-workspace' },
          { projection: { title: 1, status: 1, updatedAt: 1 } },
        )
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray(),
    );
  } catch (e) {
    return fail(e, correlationId(request));
  }
}
export { handle as GET, handle as POST };
