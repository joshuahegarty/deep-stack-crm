import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Aggregate buyer questions across every sales room tied to a company.
 * Used by the company detail page to show a "Questions from buyers" widget
 * with an unread count badge. Newest first so the most recent question is
 * always visible.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;

    // Find all rooms for this company (direct company relation OR via deal)
    const rooms = await prisma.salesRoom.findMany({
      where: {
        OR: [{ companyId: id }, { deal: { companyId: id } }],
      },
      select: { id: true, slug: true, title: true },
    });
    const roomIds = rooms.map((r) => r.id);
    const roomById = new Map(rooms.map((r) => [r.id, r]));

    if (roomIds.length === 0) {
      return NextResponse.json({ unreadCount: 0, messages: [] });
    }

    const messages = await prisma.salesRoomMessage.findMany({
      where: { roomId: { in: roomIds }, fromSide: "BUYER" },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        visitor: { select: { name: true, email: true, jobTitle: true } },
      },
    });

    const unreadCount = messages.filter((m) => !m.readBySellerAt).length;

    return NextResponse.json({
      unreadCount,
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.createdAt,
        readBySellerAt: m.readBySellerAt,
        visitor: m.visitor,
        room: roomById.get(m.roomId) ?? null,
      })),
    });
  } catch (err) {
    console.error("Error listing company messages:", err);
    return NextResponse.json({ error: "Failed to list messages" }, { status: 500 });
  }
}
