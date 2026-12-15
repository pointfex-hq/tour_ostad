import { adminCmsOptions, runAdminCmsRoute } from '@/lib/cms/admin-cms-route';
import { getAdminCmsContent, updateCmsContent } from '@/lib/cms/cms-repository';
import { cmsLanguageQuerySchema, cmsUpdateSchema } from '@/lib/cms/cms-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function language(request: Request) {
  const parsed = cmsLanguageQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid CMS language.');
  return parsed.data.lang;
}

export async function GET(request: Request, context: RouteContext<'/api/v1/admin/cms/[slug]'>) {
  return runAdminCmsRoute(request, 'admin-cms-detail', async ({ db }) => {
    const { slug } = await context.params;
    return { data: await getAdminCmsContent(db, slug, language(request)) };
  });
}

export async function PATCH(request: Request, context: RouteContext<'/api/v1/admin/cms/[slug]'>) {
  return runAdminCmsRoute(request, 'admin-cms-update', async ({ db, actor, correlation }) => {
    const { slug } = await context.params;
    const input = await parseJsonBody(request, cmsUpdateSchema);
    const content = await updateCmsContent(db, slug, language(request), input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'cms.updated',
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
