import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Public messages endpoint for the buyer-facing /r/[slug] conversation
 * console. No auth — buyer identity is established via visitorId, which the
 * client reads from the dcrm_sr_visitor_* cookie.
 *
 * GET  — list all messages for a room so the buyer can see the full thread
 *        (both sides). Marks any unread SELLER messages as read-by-buyer.
 * POST — buyer posts a new question. Body: { visitorId, body }. The visitor
 *        must have an email on record (they've been through the soft gate)
 *        so the rep knows who's asking.
 */

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const room = await prisma.salesRoom.findUnique({
      where: { slug },
      select: { id: true, status: true },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (room.status === "ARCHIVED") {
      return NextResponse.json({ error: "Room archived" }, { status: 410 });
    }

    const messages = await prisma.salesRoomMessage.findMany({
      where: { roomId: room.id },
      orderBy: { createdAt: "asc" },
      include: {
        visitor: { select: { id: true, name: true, email: true, jobTitle: true } },
        sender: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(messages);
  } catch (err) {
    console.error("Error listing public messages:", err);
    return NextResponse.json({ error: "Failed to list messages" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await request.json();
    const { visitorId, body: messageBody } = body as {
      visitorId?: string;
      body?: string;
    };

    if (!visitorId || !messageBody?.trim()) {
      return NextResponse.json(
        { error: "visitorId and body are required" },
        { status: 400 }
      );
    }

    const room = await prisma.salesRoom.findUnique({
      where: { slug },
      select: {
        id: true,
        status: true,
        title: true,
        deal: { select: { owner: { select: { id: true, name: true, email: true } } } },
      },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (room.status === "ARCHIVED") {
      return NextResponse.json({ error: "Room archived" }, { status: 410 });
    }

    // Verify the visitor belongs to this room and has an email (they've been
    // through the soft gate). This is the "logged in with their email" check.
    const visitor = await prisma.salesRoomVisitor.findUnique({
      where: { id: visitorId },
      select: { id: true, roomId: true, email: true, name: true },
    });
    if (!visitor || visitor.roomId !== room.id) {
      return NextResponse.json({ error: "Unknown visitor" }, { status: 404 });
    }
    if (!visitor.email) {
      return NextResponse.json(
        { error: "Please enter your email before posting a message" },
        { status: 403 }
      );
    }

    const message = await prisma.salesRoomMessage.create({
      data: {
        roomId: room.id,
        fromSide: "BUYER",
        body: messageBody.trim(),
        visitorId: visitor.id,
      },
      include: {
        visitor: { select: { id: true, name: true, email: true, jobTitle: true } },
        sender: { select: { id: true, name: true } },
      },
    });

    // Also log an event so heat score + activity feed reflect the question.
    await prisma.salesRoomEvent.create({
      data: {
        roomId: room.id,
        visitorId: visitor.id,
        type: "COMMENT_ADDED",
        payload: { messageId: message.id },
      },
    });

    // Bump the room's last activity timestamp so the seller-side list sorts
    // correctly and "cooling" alerts reset.
    await prisma.salesRoom.update({
      where: { id: room.id },
      data: { lastActivityAt: new Date() },
    });

    // TODO: email the deal owner. We don't have email infra wired up yet, so
    // log the notification for now — the seller still sees it via the in-app
    // badge on the company card and the room detail conversation panel.
    if (room.deal?.owner?.email) {
      console.log(
        `[sales-room-message] New buyer question in room "${room.title}" — ` +
          `would email ${room.deal.owner.email}: ${messageBody.slice(0, 80)}`
      );
    }

    return NextResponse.json(message, { status: 201 });
  } catch (err) {
    console.error("Error creating public message:", err);
    return NextResponse.json({ error: "Failed to create message" }, { status: 500 });
  }
}

// Mark all seller messages as read-by-buyer. Called by the buyer console when
// the panel is opened / in view. No body.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    const { visitorId } = body as { visitorId?: string };
    if (!visitorId) {
      return NextResponse.json({ error: "visitorId required" }, { status: 400 });
    }

    const room = await prisma.salesRoom.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await prisma.salesRoomMessage.updateMany({
      where: { roomId: room.id, fromSide: "SELLER", readByBuyerAt: null },
      data: { readByBuyerAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error marking buyer-read:", err);
    return NextResponse.json({ error: "Failed to mark read" }, { status: 500 });
  }
}
