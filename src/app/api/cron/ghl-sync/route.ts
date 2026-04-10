import { NextRequest, NextResponse } from "next/server";
import { runGhlSync } from "@/lib/ghl-sync";

/**
 * Scheduled GHL sync endpoint.
 *
 * Intended to be hit by a scheduler (Railway Cron, cron-job.org, etc.)
 * on an interval (e.g. every 15 minutes).
 *
 * Protected by a shared secret. Set CRON_SECRET in Railway env vars
 * and configure the scheduler to send it as either:
 *   - Authorization: Bearer <secret>
 *   - ?token=<secret>   (query string, for schedulers that can't set headers)
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on the server" },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const tokenParam = request.nextUrl.searchParams.get("token");

  if (bearer !== secret && tokenParam !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runGhlSync();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
