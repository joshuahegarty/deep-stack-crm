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
        company: {
          include: {
            contacts: {
              orderBy: [{ isPrimaryContact: "desc" }, { lastName: "asc" }],
            },
          },
        },
        contacts: true,
        owner: true,
        activities: {
          orderBy: { createdAt: "desc" },
          include: { owner: { select: { id: true, name: true } } },
        },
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
      weeklyRevenue,
      weeklyMargin,
      parcelsPerWeek,
      marginPerShipment,
      googleFolderUrl,
      offerNotes,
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
        ...(weeklyRevenue !== undefined && { weeklyRevenue }),
        ...(weeklyMargin !== undefined && { weeklyMargin }),
        ...(parcelsPerWeek !== undefined && {
          parcelsPerWeek: parcelsPerWeek === null || parcelsPerWeek === ""
            ? null
            : parseInt(String(parcelsPerWeek)),
        }),
        ...(marginPerShipment !== undefined && {
          marginPerShipment: marginPerShipment === null || marginPerShipment === ""
            ? null
            : parseFloat(String(marginPerShipment)),
        }),
        ...(googleFolderUrl !== undefined && { googleFolderUrl: googleFolderUrl || null }),
        ...(offerNotes !== undefined && { offerNotes: offerNotes || null }),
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
        company: {
          include: {
            contacts: {
              orderBy: [{ isPrimaryContact: "desc" }, { lastName: "asc" }],
            },
          },
        },
        contacts: true,
        owner: true,
        activities: {
          orderBy: { createdAt: "desc" },
          include: { owner: { select: { id: true, name: true } } },
        },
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
    const { stageId, demoCompleted, note } = body;

    // If only updating demoCompleted (no stage change)
    if (!stageId && demoCompleted !== undefined) {
      const deal = await prisma.deal.update({
        where: { id },
        data: { demoCompleted },
        include: { stage: true, company: true, owner: true },
      });
      return NextResponse.json(deal);
    }

    if (!stageId) {
      return NextResponse.json(
        { error: "stageId is required" },
        { status: 400 }
      );
    }

    // Get the current deal to record the "from" stage
    const currentDeal = await prisma.deal.findUnique({
      where: { id },
      select: { stageId: true },
    });

    if (!currentDeal) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    // Don't create history if stage hasn't actually changed
    const stageChanged = currentDeal.stageId !== stageId;

    // Check if the target stage is a "won" or "lost" stage to auto-set closedAt
    const stage = await prisma.pipelineStage.findUnique({
      where: { id: stageId },
    });

    // Update the deal and create audit trail in a single transaction
    const [deal] = await prisma.$transaction([
      prisma.deal.update({
        where: { id },
        data: {
          stageId,
          ...(demoCompleted !== undefined && { demoCompleted }),
          ...(stage?.isWon || stage?.isLost
            ? { closedAt: new Date() }
            : { closedAt: null }),
        },
        include: {
          stage: true,
          company: true,
          owner: true,
        },
      }),
      // Create stage history record only if stage actually changed
      ...(stageChanged
        ? [
            prisma.dealStageHistory.create({
              data: {
                dealId: id,
                fromStageId: currentDeal.stageId,
                toStageId: stageId,
                note: note || null,
              },
            }),
          ]
        : []),
    ]);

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
