import { NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import { getConsentUrl } from "@/lib/google";

/**
 * GET /api/integrations/google/connect
 * Redirects the user to Google's OAuth consent screen.
 */
export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const url = getConsentUrl(user.id);
  return NextResponse.redirect(url);
}
