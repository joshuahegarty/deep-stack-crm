import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { disconnectGoogle } from "@/lib/google";

/**
 * GET /api/integrations/google/status
 * Returns the current user's Google connection status.
 */
export async function GET() {
  const sessionUser = await getSession();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      googleEmail: true,
      googleRefreshToken: true,
      gmailSyncEnabled: true,
      gmailLastSyncAt: true,
    },
  });

  return NextResponse.json({
    connected: !!user?.googleRefreshToken,
    googleEmail: user?.googleEmail || null,
    gmailSyncEnabled: user?.gmailSyncEnabled || false,
    gmailLastSyncAt: user?.gmailLastSyncAt || null,
  });
}

/**
 * DELETE /api/integrations/google/status
 * Disconnects Google for the current user.
 */
export async function DELETE() {
  const sessionUser = await getSession();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  await disconnectGoogle(sessionUser.id);
  return NextResponse.json({ disconnected: true });
}

/**
 * PATCH /api/integrations/google/status
 * Toggle gmailSyncEnabled.
 */
export async function PATCH(request: NextRequest) {
  const sessionUser = await getSession();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const body = await request.json();
  const { gmailSyncEnabled } = body;

  await prisma.user.update({
    where: { id: sessionUser.id },
    data: { gmailSyncEnabled: !!gmailSyncEnabled },
  });

  return NextResponse.json({ gmailSyncEnabled: !!gmailSyncEnabled });
}
