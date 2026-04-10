import { NextResponse } from "next/server";
import { testGhlConnection } from "@/lib/ghl-client";

/**
 * Diagnostic endpoint for the GHL integration.
 * Calls the real GHL API with current env vars and reports success/failure.
 *
 * Visit /api/integrations/ghl/test in the browser or via curl to verify
 * that GHL_API_KEY / GHL_LOCATION_ID / GHL_API_VERSION are configured
 * correctly before running a full sync.
 */
export async function GET() {
  try {
    const result = await testGhlConnection();
    return NextResponse.json({
      ok: true,
      ...result,
      message: `GHL ${result.version} reachable. Fetched ${result.sample} sample contacts.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        ok: false,
        error: message,
        hint:
          "Check GHL_API_KEY, GHL_LOCATION_ID, and GHL_API_VERSION env vars. " +
          "Default is v2 (services.leadconnectorhq.com) and requires a location id. " +
          "If your key is a legacy v1 Location API Key, set GHL_API_VERSION=v1.",
      },
      { status: 500 }
    );
  }
}
