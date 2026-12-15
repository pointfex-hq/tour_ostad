import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { USE_MOCK_API } from './lib/runtime-mode';

const protectedPrefixes = ['/account', '/bookings', '/checkout', '/admin', '/staff'];

export function middleware(request: NextRequest) {
  const needsAuth = protectedPrefixes.some((prefix) => request.nextUrl.pathname.startsWith(prefix));
  const hasSession = Boolean(request.cookies.get('tour_ostad_session'));
  if (needsAuth && !hasSession && !USE_MOCK_API) {
    const url = request.nextUrl.clone(); url.pathname = '/auth/login'; url.searchParams.set('next', request.nextUrl.pathname); return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/account/:path*', '/bookings/:path*', '/checkout/:path*', '/admin/:path*', '/staff/:path*'] };

