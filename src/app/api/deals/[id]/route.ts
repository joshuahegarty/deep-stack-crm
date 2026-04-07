import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deal = await prisma.deal.findUnique({
      where: { id },
      include: {
        stage: true,
        company: true,
        contacts: true,
        owner: true,
        activities: true,
        notes: true,
      },
    });

    if (!deal) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    return NextResponse.json(deal);
  } catch (error) {
    console.error("Error fetching deal:", error);
    return NextResponse.json(
      { error: "Failed to fetch deal" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      title,
      stageId,
      value,
      currency,
      probability,
      expectedCloseDate,
      description,
      companyId,
      contactIds,
      closedAt,
    } = body;

    const deal = await prisma.deal.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(stageId && { stageId }),
        ...(value !== undefined && { value }),
        ...(currency && { currency }),
        ...(probability !== undefined && { probability }),
        ...(expectedCloseDate && {
          expectedCloseDate: new Date(expectedCloseDate),
        }),
        ...(description !== undefined && { description }),
        ...(companyId !== undefined && { companyId }),
        ...(closedAt !== undefined && {
          closedAt: closedAt ? new Date(closedAt) : null,
        }),
        ...(contactIds && {
          contacts: {
            set: contactIds.map((id: string) => ({ id })),
          },
        }),
      },
      include: {
        stage: true,
        company: true,
        contacts: true,
        owner: true,
        activities: true,
        notes: true,
      },
    });

    return NextResponse.json(deal);
  } catch (error) {
    console.error("Error updating deal:", error);
    return NextResponse.json(
      { error: "Failed to update deal" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { stageId } = body;

    if (!stageId) {
      return NextResponse.json(
        { error: "stageId is required" },
        { status: 400 }
      );
    }

    // Check if the stage is a "won" or "lost" stage to auto-set closedAt
    const stage = await prisma.pipelineStage.findUnique({
      where: { id: stageId },
    });

    const deal = await prisma.deal.update({
      where: { id },
      data: {
        stageId,
        ...(stage?.isWon || stage?.isLost
          ? { closedAt: new Date() }
          : { closedAt: null }),
      },
      include: {
        stage: true,
        company: true,
        owner: true,
      },
    });

    return NextResponse.json(deal);
  } catch (error) {
    console.error("Error patching deal:", error);
    return NextResponse.json(
      { error: "Failed to update deal stage" },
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
    await prisma.deal.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting deal:", error);
    return NextResponse.json(
      { error: "Failed to delete deal" },
      { status: 500 }
    );
  }
}
