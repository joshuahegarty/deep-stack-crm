import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const grouped = searchParams.get("grouped") === "true";

    // Role-based filtering: ADMINs and MANAGERs see every deal (leadership
    // view). MEMBERs (sales reps) are scoped to deals they own.
    const sessionUser = await getSession();
    const canSeeAll = sessionUser?.role === "ADMIN" || sessionUser?.role === "MANAGER";
    const ownerFilter = !canSeeAll && sessionUser?.id ? { ownerId: sessionUser.id } : {};

    const deals = await prisma.deal.findMany({
      where: ownerFilter,
      include: {
        stage: true,
        company: true,
        contacts: true,
        owner: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (grouped) {
      const dealsByStage = deals.reduce(
        (acc, deal) => {
          if (!acc[deal.stageId]) {
            acc[deal.stageId] = {
              stage: deal.stage,
              deals: [],
            };
          }
          acc[deal.stageId].deals.push(deal);
          return acc;
        },
        {} as Record<
          string,
          {
            stage: typeof deals[0]["stage"];
            deals: typeof deals;
          }
        >
      );

      return NextResponse.json(dealsByStage);
    }

    return NextResponse.json(deals);
  } catch (error) {
    console.error("Error fetching deals:", error);
    return NextResponse.json(
      { error: "Failed to fetch deals" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      title,
      stageId,
      ownerId,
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
    } = body;

    if (!title || !stageId || !ownerId) {
      return NextResponse.json(
        {
          error: "Missing required fields: title, stageId, ownerId",
        },
        { status: 400 }
      );
    }

    const deal = await prisma.deal.create({
      data: {
        title,
        stageId,
        ownerId,
        value,
        weeklyRevenue,
        weeklyMargin,
        parcelsPerWeek: parcelsPerWeek ? parseInt(String(parcelsPerWeek)) : undefined,
        marginPerShipment: marginPerShipment ? parseFloat(String(marginPerShipment)) : undefined,
        googleFolderUrl,
        offerNotes,
        currency,
        probability,
        expectedCloseDate: expectedCloseDate
          ? new Date(expectedCloseDate)
          : undefined,
        description,
        companyId,
        contacts: contactIds
          ? {
              connect: contactIds.map((id: string) => ({ id })),
            }
          : undefined,
        // Create initial stage history entry when deal is first created
        stageHistory: {
          create: {
            toStageId: stageId,
            fromStageId: undefined,
            note: "Deal created",
          },
        },
      },
      include: {
        stage: true,
        company: true,
        contacts: true,
        owner: true,
      },
    });

    return NextResponse.json(deal, { status: 201 });
  } catch (error) {
    console.error("Error creating deal:", error);
    return NextResponse.json(
      { error: "Failed to create deal" },
      { status: 500 }
    );
  }
}
