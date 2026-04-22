import { NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import { syncGmail } from "@/lib/google-gmail";

/**
 * POST /api/integrations/google/gmail-sync
 * Triggers a Gmail sync for the current user. Can be called manually
 * from the UI or on a schedule.
 */
export async function POST() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const created = await syncGmail(user.id);

  return NextResponse.json({
    synced: created,
    message: created > 0
      ? `Imported ${created} email${created === 1 ? "" : "s"} as activities`
      : "No new emails to import",
  });
}
