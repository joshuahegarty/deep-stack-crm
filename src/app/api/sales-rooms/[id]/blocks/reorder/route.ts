import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Reorder blocks in a single atomic transaction.
 *
 * Body: { order: string[] }  — array of block IDs in the desired order.
 * We rewrite the `order` column of each block as (index * 10) so there's
 * always gap for future inserts without a renumber pass.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const order: string[] = body.order;

    if (!Array.isArray(order) || order.some((v) => typeof v !== "string")) {
      return NextResponse.json(
        { error: "order must be an array of block IDs" },
        { status: 400 }
      );
    }

    // Sanity check: every block in the payload must belong to this room,
    // and the count must match. This prevents the client from accidentally
    // orphaning blocks during a partial reorder.
    const existing = await prisma.salesRoomBlock.findMany({
      where: { roomId: id },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((b) => b.id));
    if (order.length !== existingIds.size || !order.every((o) => existingIds.has(o))) {
      return NextResponse.json(
        { error: "Reorder payload must include every block in the room exactly once" },
        { status: 400 }
      );
    }

    await prisma.$transaction(
      order.map((blockId, idx) =>
        prisma.salesRoomBlock.update({
          where: { id: blockId },
          data: { order: idx * 10 },
        })
      )
    );

    const reordered = await prisma.salesRoomBlock.findMany({
      where: { roomId: id },
      orderBy: { order: "asc" },
    });
    return NextResponse.json(reordered);
  } catch (err) {
    console.error("Error reordering blocks:", err);
    return NextResponse.json({ error: "Failed to reorder blocks" }, { status: 500 });
  }
}
