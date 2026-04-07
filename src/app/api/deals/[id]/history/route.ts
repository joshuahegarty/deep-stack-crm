import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const history = await prisma.dealStageHistory.findMany({
      where: { dealId: id },
      include: {
        fromStage: { select: { id: true, name: true, colour: true, order: true } },
        toStage: { select: { id: true, name: true, colour: true, order: true } },
        movedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(history);
  } catch (error) {
    console.error("Error fetching deal history:", error);
    return NextResponse.json(
      { error: "Failed to fetch deal history" },
      { status: 500 }
    );
  }
}
