import { adminCmsOptions, runAdminCmsRoute } from '@/lib/cms/admin-cms-route';
import { createCmsContent, listCmsContent } from '@/lib/cms/cms-repository';
import { cmsCreateSchema, cmsListQuerySchema } from '@/lib/cms/cms-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminCmsRoute(request, 'admin-cms-list', async ({ db }) => {
    const parsed = cmsListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid CMS filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listCmsContent(db, parsed.data);
    return {
      data: result.content,
      meta: { page: result.page, pageSize: result.pageSize, total: result.total, totalPages: result.totalPages },
    };
  });
}

export async function POST(request: Request) {
  return runAdminCmsRoute(request, 'admin-cms-create', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, cmsCreateSchema);
    const content = await createCmsContent(db, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'cms.created',
      targetType: 'cmsContent',
      targetId: content.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { slug: content.slug, language: content.language, status: content.status, version: content.version },
    });
    return { data: content };
  });
}

export function OPTIONS(request: Request) {
  return adminCmsOptions(request);
}
