// RH-04: Serves the v1 OpenAPI document as JSON for Swagger UI / Postman
// (OT-15) and the frontend teams. Cacheable for 5 minutes; regenerated
// from lib/server/openapi.ts so the spec never drifts from the routes.
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { buildOpenApiSpec } from '@/lib/server/openapi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 300;

export async function GET(request: Request) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const response = Response.json(buildOpenApiSpec(), { status: 200 });
  applyCors(request, response);
  return response;
}

export async function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
