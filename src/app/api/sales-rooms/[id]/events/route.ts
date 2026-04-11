import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recomputeHeatScore } from "@/lib/sales-room";
import { SalesRoomEventType } from "@/generated/prisma/enums";

/**
 * Public endpoint — log a buyer-side event against a sales room and refresh
 * the heat score. Used by the /r/[slug] page to track:
 *   - ROOM_OPENED on initial load
 *   - BLOCK_VIEWED on scroll / tab
 *   - VISITOR_IDENTIFIED when the soft-gate email is submitted
 *   - DOC_DOWNLOADED, VIDEO_STARTED, etc. on interaction
 *
 * No auth. Rate limiting is not applied in phase 1 — we'll add it once the
 * endpoint is live if we see abuse.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { type, visitorId, blockId, payload } = body as {
      type: SalesRoomEventType;
      visitorId?: string;
      blockId?: string;
      payload?: unknown;
    };

    if (!type) {
      return NextResponse.json({ error: "type is required" }, { status: 400 });
    }

    // Validate the room exists and is not archived.
    const room = await prisma.salesRoom.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (room.status === "ARCHIVED") {
      return NextResponse.json({ error: "Room archived" }, { status: 410 });
    }

    await prisma.salesRoomEvent.create({
      data: {
        roomId: id,
        visitorId: visitorId || null,
        type,
        blockId: blockId || null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload: (payload as any) ?? undefined,
      },
    });

    // Bump the visitor's last-seen and visit count when this is a meaningful event.
    if (visitorId && (type === "ROOM_OPENED" || type === "VISITOR_IDENTIFIED")) {
      await prisma.salesRoomVisitor.update({
        where: { id: visitorId },
        data: {
          lastSeenAt: new Date(),
          ...(type === "ROOM_OPENED" ? { visitCount: { increment: 1 } } : {}),
        },
      }).catch(() => {
        // swallow if the visitor id was stale — event is still stored
      });
    }

    // Heat recompute is cheap (one query + one update) so we do it inline.
    // If this becomes hot in production we can debounce or batch it.
    await recomputeHeatScore(id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error logging room event:", err);
    return NextResponse.json({ error: "Failed to log event" }, { status: 500 });
  }
}
