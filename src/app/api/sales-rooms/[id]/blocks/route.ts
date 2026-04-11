import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";
import { SalesRoomBlockType } from "@/generated/prisma/enums";

/**
 * Sales room blocks — list + create.
 *
 * GET  — list all blocks for a room (ordered). Used by the seller-side
 *        detail page when it rehydrates after an edit.
 * POST — append a new block to the room. Body:
 *          { type, title, bodyMarkdown?, fileUrl?, fileName?, fileSizeBytes?,
 *            videoUrl?, videoThumbnail?, imageUrl?, imageAlt?, imageCaption?,
 *            transcriptText?, rateCardJson?, libraryItemId? }
 *        New block's order = max(current) + 10 so there's always space to
 *        slot blocks between existing ones with a future move operation.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;

    const blocks = await prisma.salesRoomBlock.findMany({
      where: { roomId: id },
      orderBy: { order: "asc" },
    });
    return NextResponse.json(blocks);
  } catch (err) {
    console.error("Error listing blocks:", err);
    return NextResponse.json({ error: "Failed to list blocks" }, { status: 500 });
  }
}

interface NewBlockBody {
  type: SalesRoomBlockType;
  title: string;
  bodyMarkdown?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSizeBytes?: number | null;
  videoUrl?: string | null;
  videoThumbnail?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imageCaption?: string | null;
  transcriptText?: string | null;
  rateCardJson?: unknown;
  libraryItemId?: string | null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;
    const body: NewBlockBody = await request.json();

    if (!body.type || !body.title) {
      return NextResponse.json(
        { error: "type and title are required" },
        { status: 400 }
      );
    }

    const room = await prisma.salesRoom.findUnique({ where: { id }, select: { id: true } });
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

    // Figure out the next order value so the block appends to the end.
    const last = await prisma.salesRoomBlock.findFirst({
      where: { roomId: id },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const nextOrder = (last?.order ?? -10) + 10;

    // If the block was created from a library item, copy the payload from
    // the library so the block stays stable even if the library changes.
    let payload: Partial<NewBlockBody> = { ...body };
    if (body.libraryItemId) {
      const item = await prisma.resourceLibraryItem.findUnique({
        where: { id: body.libraryItemId, isActive: true },
      });
      if (item) {
        payload = {
          type: item.type,
          title: body.title?.trim() || item.title,
          bodyMarkdown: item.bodyMarkdown,
          fileUrl: item.fileUrl,
          fileName: item.fileName,
          fileSizeBytes: item.fileSizeBytes,
          videoUrl: item.videoUrl,
          videoThumbnail: item.videoThumbnail,
          imageUrl: item.imageUrl,
          imageAlt: item.imageAlt,
          imageCaption: item.imageCaption,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          rateCardJson: item.rateCardJson as any,
          libraryItemId: item.id,
        };
      }
    }

    const block = await prisma.salesRoomBlock.create({
      data: {
        roomId: id,
        type: payload.type!,
        title: payload.title!,
        order: nextOrder,
        bodyMarkdown: payload.bodyMarkdown ?? null,
        fileUrl: payload.fileUrl ?? null,
        fileName: payload.fileName ?? null,
        fileSizeBytes: payload.fileSizeBytes ?? null,
        videoUrl: payload.videoUrl ?? null,
        videoThumbnail: payload.videoThumbnail ?? null,
        imageUrl: payload.imageUrl ?? null,
        imageAlt: payload.imageAlt ?? null,
        imageCaption: payload.imageCaption ?? null,
        transcriptText: payload.transcriptText ?? null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rateCardJson: (payload.rateCardJson as any) ?? undefined,
        libraryItemId: payload.libraryItemId ?? null,
      },
    });

    return NextResponse.json(block, { status: 201 });
  } catch (err) {
    console.error("Error creating block:", err);
    return NextResponse.json({ error: "Failed to create block" }, { status: 500 });
  }
}
