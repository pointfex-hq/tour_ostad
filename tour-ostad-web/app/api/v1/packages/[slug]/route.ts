import { getPublicPackageDetail } from '@/lib/catalog/package-detail-repository';
import { ApiError } from '@/lib/server/api-envelope';
import { publicReadOptions, runPublicReadRoute } from '@/lib/server/public-read-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  return runPublicReadRoute(request, 'public-package-detail', async (db) => {
    const { slug } = await context.params;
    const lang = new URL(request.url).searchParams.get('lang') ?? 'en';
    if (lang !== 'en' && lang !== 'bn') {
      throw new ApiError('VALIDATION_ERROR', 'Language must be en or bn.', { lang: 'Use en or bn.' });
    }
    return getPublicPackageDetail(db, slug, lang);
  });
}

export function OPTIONS(request: Request) {
  return publicReadOptions(request);
}
