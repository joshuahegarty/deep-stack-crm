import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForTokens } from "@/lib/google";

/**
 * GET /api/integrations/google/callback
 * OAuth2 callback — Google redirects here with ?code=...&state=userId.
 * Exchanges the code for tokens, stores them, then redirects to settings.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const userId = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    console.error("[google-callback] OAuth error:", error);
    return NextResponse.redirect(
      new URL("/settings?google=error", request.url)
    );
  }

  if (!code || !userId) {
    return NextResponse.redirect(
      new URL("/settings?google=missing", request.url)
    );
  }

  try {
    const { email } = await exchangeCodeForTokens(code, userId);
    console.log(`[google-callback] Connected Google account ${email} for user ${userId}`);
    return NextResponse.redirect(
      new URL("/settings?google=connected", request.url)
    );
  } catch (err) {
    console.error("[google-callback] Token exchange failed:", err);
    return NextResponse.redirect(
      new URL("/settings?google=error", request.url)
    );
  }
}
