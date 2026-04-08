import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, order, colour, probability, isWon, isLost } = body;

    const stage = await prisma.pipelineStage.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(order !== undefined && { order }),
        ...(colour !== undefined && { colour }),
        ...(probability !== undefined && { probability }),
        ...(isWon !== undefined && { isWon }),
        ...(isLost !== undefined && { isLost }),
      },
    });

    return NextResponse.json(stage);
  } catch (error) {
    console.error("Error updating pipeline stage:", error);
    return NextResponse.json(
      { error: "Failed to update pipeline stage" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check if any deals are using this stage
    const dealCount = await prisma.deal.count({
      where: { stageId: id },
    });

    if (dealCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${dealCount} deal${dealCount !== 1 ? "s" : ""} are in this stage` },
        { status: 400 }
      );
    }

    await prisma.pipelineStage.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting pipeline stage:", error);
    return NextResponse.json(
      { error: "Failed to delete pipeline stage" },
      { status: 500 }
    );
  }
}
