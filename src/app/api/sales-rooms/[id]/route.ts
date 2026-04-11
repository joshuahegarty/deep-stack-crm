import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";
import { heatStatusFromScore } from "@/lib/sales-room";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;

    const room = await prisma.salesRoom.findUnique({
      where: { id },
      include: {
        blocks: { orderBy: { order: "asc" } },
        mapItems: { orderBy: { order: "asc" } },
        deal: { select: { id: true, title: true } },
        company: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        visitors: { orderBy: { lastSeenAt: "desc" } },
        _count: { select: { events: true } },
      },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Pull recent events for the timeline view. 100 is enough for phase 1 —
    // we can add pagination on the detail page if rooms get really active.
    const recentEvents = await prisma.salesRoomEvent.findMany({
      where: { roomId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        visitor: { select: { id: true, email: true, name: true } },
      },
    });

    return NextResponse.json({
      ...room,
      heatStatus: heatStatusFromScore(room.heatScore, room.lastActivityAt),
      recentEvents,
    });
  } catch (err) {
    console.error("Error fetching sales room:", err);
    return NextResponse.json({ error: "Failed to fetch room" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;
    const body = await request.json();

    const room = await prisma.salesRoom.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.subtitle !== undefined && { subtitle: body.subtitle }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.ownerId !== undefined && { ownerId: body.ownerId || null }),
      },
    });
    return NextResponse.json(room);
  } catch (err) {
    console.error("Error updating sales room:", err);
    return NextResponse.json({ error: "Failed to update room" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    await prisma.salesRoom.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error archiving room:", err);
    return NextResponse.json({ error: "Failed to archive room" }, { status: 500 });
  }
}
