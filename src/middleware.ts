import { NextRequest, NextResponse } from "next/server";

/**
 * Simple middleware that checks for a NextAuth session token cookie.
 * We avoid importing the full auth config here because Prisma cannot
 * run in Edge Runtime (where middleware executes).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow auth API routes, login/register, and the public sales room
  // page (plus its public API endpoints). Buyer-facing room URLs must work
  // without any CRM login.
  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/api/sales-rooms/by-slug/") ||
    /^\/api\/sales-rooms\/[^/]+\/events\/?$/.test(pathname) ||
    /^\/api\/sales-rooms\/[^/]+\/visitors\/?$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Check for the NextAuth session token cookie
  const sessionToken =
    request.cookies.get("authjs.session-token") ||
    request.cookies.get("__Secure-authjs.session-token") ||
    request.cookies.get("next-auth.session-token") ||
    request.cookies.get("__Secure-next-auth.session-token");

  if (!sessionToken) {
    // No session — redirect to login
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Protect all routes except static assets
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
