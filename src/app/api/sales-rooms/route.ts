import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";
import { generateRoomSlug, heatStatusFromScore } from "@/lib/sales-room";
import { SalesRoomBlockType } from "@/generated/prisma/enums";

/**
 * Sales Rooms list + create endpoint.
 *
 * GET  — list rooms visible to the current user. Returns computed heat status
 *        (cold/warm/hot) alongside the raw score for the sales rooms hub.
 *
 * POST — create a new room from a deal. Body accepts:
 *          { dealId, title, subtitle?, libraryItemIds?: string[], blocks?: [...] }
 *        Library items are copied into sales_room_blocks so edits to the
 *        library don't retroactively mutate live rooms (phase 1 behaviour).
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const dealId = searchParams.get("dealId");
    const companyId = searchParams.get("companyId");

    const rooms = await prisma.salesRoom.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(dealId ? { dealId } : {}),
        ...(companyId ? { companyId } : {}),
      },
      orderBy: [{ lastActivityAt: "desc" }, { createdAt: "desc" }],
      include: {
        deal: { select: { id: true, title: true } },
        company: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        _count: { select: { visitors: true, events: true } },
      },
    });

    const withHeat = rooms.map((r) => ({
      ...r,
      heatStatus: heatStatusFromScore(r.heatScore, r.lastActivityAt),
    }));

    return NextResponse.json(withHeat);
  } catch (err) {
    console.error("Error listing sales rooms:", err);
    return NextResponse.json({ error: "Failed to list rooms" }, { status: 500 });
  }
}

interface InlineBlockInput {
  type: SalesRoomBlockType;
  title: string;
  bodyMarkdown?: string;
  fileUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  videoUrl?: string;
  videoThumbnail?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCaption?: string;
  transcriptText?: string;
  rateCardJson?: unknown;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

    const body = await request.json();
    const {
      dealId,
      title,
      subtitle,
      libraryItemIds,
      blocks,
    }: {
      dealId: string;
      title?: string;
      subtitle?: string;
      libraryItemIds?: string[];
      blocks?: InlineBlockInput[];
    } = body;

    if (!dealId) {
      return NextResponse.json({ error: "dealId is required" }, { status: 400 });
    }

    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, title: true, companyId: true, company: { select: { name: true } } },
    });
    if (!deal) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    // Pull selected library items so we can copy their payload into blocks.
    const libraryItems = libraryItemIds?.length
      ? await prisma.resourceLibraryItem.findMany({
          where: { id: { in: libraryItemIds }, isActive: true },
        })
      : [];

    // Generate a unique slug. Retry on the unlikely collision.
    let slug = generateRoomSlug(deal.id);
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await prisma.salesRoom.findUnique({ where: { slug } });
      if (!existing) break;
      slug = generateRoomSlug(deal.id);
    }

    const derivedTitle =
      title?.trim() ||
      (deal.company?.name ? `${deal.company.name} — Sales Room` : deal.title);

    // Compose the initial block list: library items first (in input order),
    // then any inline blocks the user supplied. Order = array index * 10 so
    // reordering later doesn't fight for integer space.
    const orderedBlocks: Array<{
      type: SalesRoomBlockType;
      title: string;
      order: number;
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
    }> = [];

    // Preserve the order the user selected library items in
    for (const libId of libraryItemIds || []) {
      const item = libraryItems.find((i) => i.id === libId);
      if (!item) continue;
      orderedBlocks.push({
        type: item.type,
        title: item.title,
        order: orderedBlocks.length * 10,
        bodyMarkdown: item.bodyMarkdown,
        fileUrl: item.fileUrl,
        fileName: item.fileName,
        fileSizeBytes: item.fileSizeBytes,
        videoUrl: item.videoUrl,
        videoThumbnail: item.videoThumbnail,
        imageUrl: item.imageUrl,
        imageAlt: item.imageAlt,
        imageCaption: item.imageCaption,
        rateCardJson: item.rateCardJson,
        libraryItemId: item.id,
      });
    }

    for (const b of blocks || []) {
      orderedBlocks.push({
        type: b.type,
        title: b.title,
        order: orderedBlocks.length * 10,
        bodyMarkdown: b.bodyMarkdown ?? null,
        fileUrl: b.fileUrl ?? null,
        fileName: b.fileName ?? null,
        fileSizeBytes: b.fileSizeBytes ?? null,
        videoUrl: b.videoUrl ?? null,
        videoThumbnail: b.videoThumbnail ?? null,
        imageUrl: b.imageUrl ?? null,
        imageAlt: b.imageAlt ?? null,
        imageCaption: b.imageCaption ?? null,
        transcriptText: b.transcriptText ?? null,
        rateCardJson: b.rateCardJson,
      });
    }

    // If no blocks provided, seed with a welcome block so the room isn't empty.
    if (orderedBlocks.length === 0) {
      orderedBlocks.push({
        type: "WELCOME",
        title: "Welcome",
        order: 0,
        bodyMarkdown: `Hi there — welcome to our shared space for ${deal.company?.name || "the project"}. Everything you need to move forward lives here.`,
      });
    }

    const room = await prisma.salesRoom.create({
      data: {
        slug,
        title: derivedTitle,
        subtitle: subtitle || null,
        status: "DRAFT",
        ownerId: user.id,
        dealId: deal.id,
        companyId: deal.companyId || null,
        blocks: {
          create: orderedBlocks.map((b) => ({
            type: b.type,
            title: b.title,
            order: b.order,
            bodyMarkdown: b.bodyMarkdown ?? null,
            fileUrl: b.fileUrl ?? null,
            fileName: b.fileName ?? null,
            fileSizeBytes: b.fileSizeBytes ?? null,
            videoUrl: b.videoUrl ?? null,
            videoThumbnail: b.videoThumbnail ?? null,
            imageUrl: b.imageUrl ?? null,
            imageAlt: b.imageAlt ?? null,
            imageCaption: b.imageCaption ?? null,
            transcriptText: b.transcriptText ?? null,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            rateCardJson: (b.rateCardJson as any) ?? undefined,
            libraryItemId: b.libraryItemId ?? null,
          })),
        },
      },
      include: {
        blocks: { orderBy: { order: "asc" } },
        deal: { select: { id: true, title: true } },
        company: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(room, { status: 201 });
  } catch (err) {
    console.error("Error creating sales room:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create room" },
      { status: 500 }
    );
  }
}
