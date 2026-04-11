import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Public endpoint — register (or upsert) a visitor to a sales room.
 *
 * Called by /r/[slug] when:
 *   1. A new anonymous visit creates a cookie-backed visitor
 *   2. The buyer submits the soft-gate email form, upgrading the anonymous
 *      visitor to an identified one
 *
 * Body shape:
 *   { anonymousKey, email?, name?, jobTitle? }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { anonymousKey, email, name, jobTitle } = body as {
      anonymousKey: string;
      email?: string;
      name?: string;
      jobTitle?: string;
    };

    if (!anonymousKey) {
      return NextResponse.json({ error: "anonymousKey required" }, { status: 400 });
    }

    // Validate room exists
    const room = await prisma.salesRoom.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (room.status === "ARCHIVED") {
      return NextResponse.json({ error: "Room archived" }, { status: 410 });
    }

    // Try to find an existing visitor by (roomId, email) first — this lets a
    // returning identified visitor reuse their record across devices. Fall back
    // to anonymous key for cookie-only visits.
    let visitor = email
      ? await prisma.salesRoomVisitor.findUnique({
          where: { roomId_email: { roomId: id, email } },
        })
      : null;

    if (!visitor) {
      visitor = await prisma.salesRoomVisitor.findUnique({
        where: { roomId_anonymousKey: { roomId: id, anonymousKey } },
      });
    }

    if (visitor) {
      visitor = await prisma.salesRoomVisitor.update({
        where: { id: visitor.id },
        data: {
          email: email || visitor.email,
          name: name || visitor.name,
          jobTitle: jobTitle || visitor.jobTitle,
          lastSeenAt: new Date(),
          visitCount: { increment: 1 },
        },
      });
    } else {
      visitor = await prisma.salesRoomVisitor.create({
        data: {
          roomId: id,
          anonymousKey,
          email: email || null,
          name: name || null,
          jobTitle: jobTitle || null,
        },
      });
    }

    return NextResponse.json(visitor);
  } catch (err) {
    console.error("Error registering visitor:", err);
    return NextResponse.json({ error: "Failed to register visitor" }, { status: 500 });
  }
}
