import { NextResponse } from "next/server";

export async function GET() {
  const checks: Record<string, string> = {
    status: "ok",
    timestamp: new Date().toISOString(),
    node_env: process.env.NODE_ENV || "unknown",
    has_database_url: process.env.DATABASE_URL ? "yes" : "no",
    has_database_url_direct: process.env.DATABASE_URL_DIRECT ? "yes" : "no",
    has_auth_secret: process.env.AUTH_SECRET ? "yes" : "no",
    has_auth_trust_host: process.env.AUTH_TRUST_HOST ? "yes" : "no",
    has_auth_url: process.env.AUTH_URL ? "yes" : "no",
    port: process.env.PORT || "not set",
  };

  // Try database connection
  try {
    const { prisma } = await import("@/lib/prisma");
    const result = await prisma.$queryRawUnsafe("SELECT 1 as ok");
    checks.database = "connected";
  } catch (err) {
    checks.database = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  return NextResponse.json(checks);
}
