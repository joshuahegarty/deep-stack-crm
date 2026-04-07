import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    // Get total counts
    const totalContacts = await prisma.contact.count();
    const totalCompanies = await prisma.company.count();
    const totalDeals = await prisma.deal.count();

    // Get total deal value
    const dealStats = await prisma.deal.aggregate({
      _sum: {
        value: true,
      },
    });

    const totalDealValue = dealStats._sum.value || 0;

    // Get deals by stage count
    const dealsByStage = await prisma.deal.groupBy({
      by: ["stageId"],
      _count: true,
    });

    const dealsByStageWithNames = await Promise.all(
      dealsByStage.map(async (stage) => {
        const stageInfo = await prisma.pipelineStage.findUnique({
          where: { id: stage.stageId },
        });
        return {
          stageId: stage.stageId,
          stageName: stageInfo?.name || "Unknown",
          count: stage._count,
        };
      })
    );

    // Get recent activities (last 10)
    const recentActivities = await prisma.activity.findMany({
      take: 10,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        owner: true,
        contact: true,
        company: true,
        deal: true,
      },
    });

    // Get upcoming activities (next 7 days)
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    const upcomingActivities = await prisma.activity.findMany({
      where: {
        dueDate: {
          gte: today,
          lte: nextWeek,
        },
        completedAt: null,
      },
      orderBy: {
        dueDate: "asc",
      },
      include: {
        owner: true,
        contact: true,
        company: true,
        deal: true,
      },
    });

    return NextResponse.json({
      totalContacts,
      totalCompanies,
      totalDeals,
      totalDealValue: totalDealValue.toString(),
      dealsByStage: dealsByStageWithNames,
      recentActivities,
      upcomingActivities,
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats" },
      { status: 500 }
    );
  }
}
