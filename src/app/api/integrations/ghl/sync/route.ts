import { NextResponse } from "next/server";
import { runGhlSync } from "@/lib/ghl-sync";
import { prisma } from "@/lib/prisma";

/**
 * Manual sync trigger. POST only.
 * Returns what was done in the current run plus the stored state.
 */
export async function POST() {
  const result = await runGhlSync();
  const status = await prisma.integrationState.findUnique({
    where: { provider: "ghl" },
  });
  return NextResponse.json({ result, status }, { status: result.ok ? 200 : 500 });
}

/**
 * GET returns the current sync state (last run, counts, etc.)
 * so the dashboard button can show status without triggering a sync.
 */
export async function GET() {
  const status = await prisma.integrationState.findUnique({
    where: { provider: "ghl" },
  });
  return NextResponse.json({ status });
}
