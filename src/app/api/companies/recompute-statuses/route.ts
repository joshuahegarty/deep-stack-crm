import { NextResponse } from "next/server";
import { recomputeAllCompanyStatuses } from "@/lib/company-status";

/**
 * Admin/maintenance endpoint — recompute every company's status from its
 * current deals + activity history. Safe to call at any time; idempotent.
 * Intended for one-off refreshes after the status-lifecycle migration.
 */
export async function POST() {
  try {
    const result = await recomputeAllCompanyStatuses();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Recompute statuses failed:", err);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
