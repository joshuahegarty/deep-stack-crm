import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Seller-side messages endpoint for the sales room conversation console.
 *
 * GET   — list all messages in the room, newest first order for display.
 *         Automatically marks unread buyer messages as read-by-seller so
 *         the company-card badge clears once the rep opens the thread.
 * POST  — post a seller reply. Body: { body }. Uses the authed user as sender.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;

    const messages = await prisma.salesRoomMessage.findMany({
      where: { roomId: id },
      orderBy: { createdAt: "asc" },
      include: {
        visitor: { select: { id: true, name: true, email: true, jobTitle: true } },
        sender: { select: { id: true, name: true } },
      },
    });

    // Mark buyer messages as read-by-seller — the rep is looking at them now.
    await prisma.salesRoomMessage.updateMany({
      where: { roomId: id, fromSide: "BUYER", readBySellerAt: null },
      data: { readBySellerAt: new Date() },
    });

    return NextResponse.json(messages);
  } catch (err) {
    console.error("Error listing messages:", err);
    return NextResponse.json({ error: "Failed to list messages" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const { body: messageBody } = body as { body?: string };
    if (!messageBody?.trim()) {
      return NextResponse.json({ error: "body is required" }, { status: 400 });
    }

    const room = await prisma.salesRoom.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

    const message = await prisma.salesRoomMessage.create({
      data: {
        roomId: id,
        fromSide: "SELLER",
        body: messageBody.trim(),
        senderId: user.id,
        // Seller reads their own messages when they send them.
        readBySellerAt: new Date(),
      },
      include: {
        visitor: { select: { id: true, name: true, email: true, jobTitle: true } },
        sender: { select: { id: true, name: true } },
      },
    });

    await prisma.salesRoom.update({
      where: { id },
      data: { lastActivityAt: new Date() },
    });

    return NextResponse.json(message, { status: 201 });
  } catch (err) {
    console.error("Error creating message:", err);
    return NextResponse.json({ error: "Failed to create message" }, { status: 500 });
  }
}
