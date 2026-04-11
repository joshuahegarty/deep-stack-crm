import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Individual block operations — update, delete. All scoped to the parent room.
 *
 * PUT accepts any subset of the block fields, including `order` which the
 * drag-and-drop UI uses to reorder blocks. To reorder multiple blocks at once
 * hit the /reorder endpoint instead (keeps the transaction atomic).
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; blockId: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id, blockId } = await params;

    // Ensure the block actually belongs to the room in the URL
    const existing = await prisma.salesRoomBlock.findUnique({
      where: { id: blockId },
      select: { roomId: true },
    });
    if (!existing) return NextResponse.json({ error: "Block not found" }, { status: 404 });
    if (existing.roomId !== id)
      return NextResponse.json({ error: "Block does not belong to this room" }, { status: 403 });

    const body = await request.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: Record<string, any> = {};
    const allowed = [
      "title",
      "bodyMarkdown",
      "fileUrl",
      "fileName",
      "fileSizeBytes",
      "videoUrl",
      "videoThumbnail",
      "imageUrl",
      "imageAlt",
      "imageCaption",
      "transcriptText",
      "rateCardJson",
      "order",
    ];
    for (const key of allowed) {
      if (body[key] !== undefined) data[key] = body[key];
    }

    const block = await prisma.salesRoomBlock.update({
      where: { id: blockId },
      data,
    });
    return NextResponse.json(block);
  } catch (err) {
    console.error("Error updating block:", err);
    return NextResponse.json({ error: "Failed to update block" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; blockId: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id, blockId } = await params;

    const existing = await prisma.salesRoomBlock.findUnique({
      where: { id: blockId },
      select: { roomId: true },
    });
    if (!existing) return NextResponse.json({ error: "Block not found" }, { status: 404 });
    if (existing.roomId !== id)
      return NextResponse.json({ error: "Block does not belong to this room" }, { status: 403 });

    await prisma.salesRoomBlock.delete({ where: { id: blockId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error deleting block:", err);
    return NextResponse.json({ error: "Failed to delete block" }, { status: 500 });
  }
}
