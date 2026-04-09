import { NextRequest, NextResponse } from "next/server";

/**
 * Simple middleware that checks for a NextAuth session token cookie.
 * We avoid importing the full auth config here because Prisma cannot
 * run in Edge Runtime (where middleware executes).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow auth API routes and login/register pages
  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register")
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
