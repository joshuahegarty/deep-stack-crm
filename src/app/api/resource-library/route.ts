import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Resource library API.
 *
 * GET  — any authenticated user (sales users pick from this list when
 *        building a sales room). Supports ?type=...&category=... filters.
 * POST — admin-only (library is curated to keep content on-brand).
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const category = searchParams.get("category");
    const includeInactive = searchParams.get("includeInactive") === "true";

    const items = await prisma.resourceLibraryItem.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(type ? { type: type as never } : {}),
        ...(category ? { category: category as never } : {}),
      },
      orderBy: [{ category: "asc" }, { title: "asc" }],
      include: {
        owner: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(items);
  } catch (err) {
    console.error("Error fetching resource library:", err);
    return NextResponse.json({ error: "Failed to fetch library" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can add to the resource library" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      title,
      description,
      type,
      category,
      tags,
      bodyMarkdown,
      fileUrl,
      fileName,
      fileSizeBytes,
      videoUrl,
      videoThumbnail,
      rateCardJson,
    } = body;

    if (!title || !type) {
      return NextResponse.json(
        { error: "Missing required fields: title, type" },
        { status: 400 }
      );
    }

    const item = await prisma.resourceLibraryItem.create({
      data: {
        title,
        description: description || null,
        type,
        category: category || null,
        tags: Array.isArray(tags) ? tags : [],
        bodyMarkdown: bodyMarkdown || null,
        fileUrl: fileUrl || null,
        fileName: fileName || null,
        fileSizeBytes: fileSizeBytes ?? null,
        videoUrl: videoUrl || null,
        videoThumbnail: videoThumbnail || null,
        rateCardJson: rateCardJson ?? null,
        ownerId: user.id,
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    console.error("Error creating resource library item:", err);
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}
