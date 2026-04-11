import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Global feed of unread buyer questions across every sales room the current
 * user owns (directly, or via deal ownership). Powers the top-right bell +
 * toast notifier so sales reps see new questions in real time wherever they
 * are in the app.
 */
export async function GET(_req: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

    const messages = await prisma.salesRoomMessage.findMany({
      where: {
        fromSide: "BUYER",
        readBySellerAt: null,
        room: {
          OR: [{ ownerId: user.id }, { deal: { ownerId: user.id } }],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        visitor: { select: { name: true, email: true, jobTitle: true } },
        room: {
          select: {
            id: true,
            slug: true,
            title: true,
            company: { select: { name: true } },
          },
        },
      },
    });

    return NextResponse.json({
      unreadCount: messages.length,
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.createdAt,
        visitor: m.visitor,
        room: m.room,
      })),
    });
  } catch (err) {
    console.error("Error listing buyer message notifications:", err);
    return NextResponse.json({ error: "Failed to list notifications" }, { status: 500 });
  }
}
