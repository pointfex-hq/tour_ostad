import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from './api-envelope';
import { getEnv } from './env';

const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
const issuer = 'tour-ostad:access';
export const accessSeconds = 900;

function signature(input: string) {
  const secret = getEnv().accessTokenSecret;
  if (!secret || Buffer.byteLength(secret) < 32) throw new ApiError('SERVICE_ERROR', 'Session signing is not configured.');
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function issueAccessToken(userId: string, sessionId: string) {
  const payload = Buffer.from(JSON.stringify({
    iss: issuer, sub: userId, sid: sessionId, exp: Math.floor(Date.now() / 1000) + accessSeconds,
  })).toString('base64url');
  return `${header}.${payload}.${signature(`${header}.${payload}`)}`;
}

export function verifyAccessToken(request: Request): { sub: string; sid: string } {
  const bearer = request.headers.get('authorization');
  const cookie = request.headers.get('cookie')?.match(/(?:^|;\s*)tour_ostad_session=([^;]+)/)?.[1];
  const token = bearer ? bearer.match(/^Bearer (.+)$/i)?.[1] : cookie;
  const denied = new ApiError('UNAUTHORIZED', 'A valid session is required.');
  if (!token || token.length > 2048) throw denied;
  const [prefix, payload, mac, extra] = token.split('.');
  if (prefix !== header || !payload || !mac || extra !== undefined) throw denied;
  const actual = new TextEncoder().encode(mac);
  const expected = new TextEncoder().encode(signature(`${header}.${payload}`));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw denied;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.iss !== issuer || !Number.isSafeInteger(data.exp) || data.exp <= Date.now() / 1000 ||
        !/^[0-9a-f]{24}$/.test(data.sub) || !/^[0-9a-f]{24}$/.test(data.sid)) throw denied;
    return { sub: data.sub, sid: data.sid };
  } catch {
    throw denied;
  }
}
