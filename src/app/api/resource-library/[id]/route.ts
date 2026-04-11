import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    const { id } = await params;
    const item = await prisma.resourceLibraryItem.findUnique({
      where: { id },
      include: { owner: { select: { id: true, name: true } } },
    });
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(item);
  } catch (err) {
    console.error("Error fetching library item:", err);
    return NextResponse.json({ error: "Failed to fetch item" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    const body = await request.json();
    const item = await prisma.resourceLibraryItem.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.category !== undefined && { category: body.category || null }),
        ...(body.tags !== undefined && { tags: body.tags }),
        ...(body.bodyMarkdown !== undefined && { bodyMarkdown: body.bodyMarkdown }),
        ...(body.fileUrl !== undefined && { fileUrl: body.fileUrl }),
        ...(body.fileName !== undefined && { fileName: body.fileName }),
        ...(body.fileSizeBytes !== undefined && { fileSizeBytes: body.fileSizeBytes }),
        ...(body.videoUrl !== undefined && { videoUrl: body.videoUrl }),
        ...(body.videoThumbnail !== undefined && { videoThumbnail: body.videoThumbnail }),
        ...(body.rateCardJson !== undefined && { rateCardJson: body.rateCardJson }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
    });
    return NextResponse.json(item);
  } catch (err) {
    console.error("Error updating library item:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { id } = await params;
    // Soft-delete so rooms that already reference the item keep working.
    await prisma.resourceLibraryItem.update({
      where: { id },
      data: { isActive: false },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error deleting library item:", err);
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
