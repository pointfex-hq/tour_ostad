import { ApiError } from '../server/api-envelope';

export type SslCommerzMode = 'Sandbox' | 'Live';

type ProviderPayload = Record<string, unknown>;

async function providerFetch(input: string | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz could not be reached. Please try again.');
  }
}

function baseUrl(mode: SslCommerzMode): string {
  return mode === 'Sandbox'
    ? 'https://sandbox.sslcommerz.com'
    : 'https://securepay.sslcommerz.com';
}

async function readProviderJson(response: Response): Promise<ProviderPayload> {
  if (!response.ok) {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz is unavailable. Please try again.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz returned an invalid response.');
  }
  return body as ProviderPayload;
}

export async function initiateSslCommerzCheckout(
  mode: SslCommerzMode,
  fields: URLSearchParams,
): Promise<string> {
  const response = await providerFetch(`${baseUrl(mode)}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: fields,
    signal: AbortSignal.timeout(15_000),
  });
  const result = await readProviderJson(response);
  const gatewayPageUrl = result.GatewayPageURL;
  if (result.status !== 'SUCCESS' || typeof gatewayPageUrl !== 'string') {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz did not accept the checkout request.');
  }
  const destination = new URL(gatewayPageUrl);
  if (destination.protocol !== 'https:' || destination.hostname !== new URL(baseUrl(mode)).hostname) {
    throw new ApiError('SERVICE_ERROR', 'SSLCommerz returned an untrusted checkout URL.');
  }
  return destination.toString();
}

export async function validateSslCommerzTransaction(
  mode: SslCommerzMode,
  values: { valId: string; storeId: string; storePassword: string },
): Promise<ProviderPayload> {
  const endpoint = new URL(`${baseUrl(mode)}/validator/api/validationserverAPI.php`);
  endpoint.searchParams.set('val_id', values.valId);
  endpoint.searchParams.set('store_id', values.storeId);
  endpoint.searchParams.set('store_passwd', values.storePassword);
  endpoint.searchParams.set('format', 'json');
  const response = await providerFetch(endpoint, { signal: AbortSignal.timeout(15_000) });
  return readProviderJson(response);
}
