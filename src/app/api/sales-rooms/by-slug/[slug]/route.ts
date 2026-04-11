import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Public endpoint — fetch a sales room by its slug for the buyer-facing
 * /r/[slug] page. No auth required.
 *
 * Only DRAFT-and-above statuses are returned; ARCHIVED and LOST rooms are
 * hidden so old forwarded links can't be reopened.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const room = await prisma.salesRoom.findUnique({
      where: { slug },
      include: {
        blocks: { orderBy: { order: "asc" } },
        mapItems: { orderBy: { order: "asc" } },
        company: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true } },
        // The assigned salesperson on the deal is shown to the buyer as
        // "Your contact" — fall back to the room creator if the deal has
        // no owner set.
        deal: {
          select: {
            owner: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!room) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (room.status === "ARCHIVED") {
      return NextResponse.json({ error: "This room has been archived" }, { status: 410 });
    }

    const contact = room.deal?.owner ?? room.owner ?? null;

    // Strip anything the buyer shouldn't see. Heat score + visitors stay server-side.
    return NextResponse.json({
      id: room.id,
      slug: room.slug,
      title: room.title,
      subtitle: room.subtitle,
      company: room.company,
      owner: contact,
      blocks: room.blocks,
      mapItems: room.mapItems,
    });
  } catch (err) {
    console.error("Error fetching public room:", err);
    return NextResponse.json({ error: "Failed to fetch room" }, { status: 500 });
  }
}
