import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    // ── Fetch all the data we need in parallel ──
    const [
      stages,
      deals,
      recentActivities,
      upcomingActivities,
    ] = await Promise.all([
      prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
      prisma.deal.findMany({
        include: {
          stage: true,
          company: {
            select: {
              id: true,
              name: true,
              tradingName: true,
              source: true,
              mainEmail: true,
              mainPhone: true,
              totalWeeklyMargin: true,
            },
          },
          owner: { select: { id: true, name: true } },
          contacts: { select: { id: true, email: true, mobile: true } },
        },
      }),
      prisma.activity.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { owner: true, contact: true, company: true, deal: true },
      }),
      prisma.activity.findMany({
        where: {
          dueDate: { gte: new Date(), lte: new Date(Date.now() + 7 * 86400000) },
          completedAt: null,
        },
        orderBy: { dueDate: "asc" },
        include: { owner: true, contact: true, company: true, deal: true },
      }),
    ]);

    // ── Classify stages ──
    const onboardingKeywords = ["assigned to onboarding", "go live date set", "go live"];
    const lostKeywords = ["lost"];

    const onboardingStageIds = new Set<string>();
    const lostStageIds = new Set<string>();

    stages.forEach((s) => {
      const lower = s.name.toLowerCase();
      if (s.isWon || onboardingKeywords.some((kw) => lower.includes(kw))) {
        onboardingStageIds.add(s.id);
      }
      if (s.isLost || lostKeywords.some((kw) => lower === kw || lower.includes("closed " + kw))) {
        lostStageIds.add(s.id);
      }
    });

    // ── Categorise deals ──
    const allOpenDeals = deals.filter(
      (d) => !lostStageIds.has(d.stageId)
    );
    const onboardingDeals = deals.filter((d) =>
      onboardingStageIds.has(d.stageId)
    );
    const lostDeals = deals.filter((d) => lostStageIds.has(d.stageId));
    const pipelineDeals = deals.filter(
      (d) => !onboardingStageIds.has(d.stageId) && !lostStageIds.has(d.stageId)
    );

    // ── KPI calculations ──
    const sumValue = (list: typeof deals) =>
      list.reduce((s, d) => s + (d.value ? parseFloat(String(d.value)) : 0), 0);

    const totalOpportunities = allOpenDeals.length;
    const pipelineMargin = sumValue(pipelineDeals);
    const onboardingMargin = sumValue(onboardingDeals);

    // Win rate: onboarded / (onboarded + lost)
    const decidedCount = onboardingDeals.length + lostDeals.length;
    const winRate = decidedCount > 0
      ? (onboardingDeals.length / decidedCount) * 100
      : 0;

    // Average deal margin (from onboarded deals)
    const avgDealMargin = onboardingDeals.length > 0
      ? onboardingMargin / onboardingDeals.length
      : 0;

    // ── Data completeness ──
    // 5 criteria: business name, source, owner, email, phone
    const completenessDeals = allOpenDeals;
    let completeCount = 0;
    const missingFields: Record<string, number> = {
      name: 0,
      source: 0,
      owner: 0,
      email: 0,
      phone: 0,
    };

    completenessDeals.forEach((d) => {
      const hasName = !!(d.company?.name || d.title);
      const hasSource = !!(d.company?.source);
      const hasOwner = !!(d.owner?.name);
      const hasEmail = !!(
        d.company?.mainEmail ||
        d.contacts?.some((c) => c.email)
      );
      const hasPhone = !!(
        d.company?.mainPhone ||
        d.contacts?.some((c) => c.mobile)
      );

      if (!hasName) missingFields.name++;
      if (!hasSource) missingFields.source++;
      if (!hasOwner) missingFields.owner++;
      if (!hasEmail) missingFields.email++;
      if (!hasPhone) missingFields.phone++;

      if (hasName && hasSource && hasOwner && hasEmail && hasPhone) {
        completeCount++;
      }
    });

    const completePct = completenessDeals.length > 0
      ? Math.round((completeCount / completenessDeals.length) * 100)
      : 0;

    // ── Funnel data — deals per stage with individual deal details ──
    const funnelStages = stages
      .filter((s) => !lostStageIds.has(s.id))
      .map((s) => {
        const stageDeals = allOpenDeals
          .filter((d) => d.stageId === s.id)
          .map((d) => ({
            id: d.id,
            title: d.title,
            companyName: d.company?.name || d.title,
            value: d.value ? parseFloat(String(d.value)) : 0,
            createdAt: d.createdAt,
          }))
          .sort((a, b) => b.value - a.value);

        return {
          id: s.id,
          name: s.name,
          order: s.order,
          colour: s.colour,
          count: stageDeals.length,
          totalValue: stageDeals.reduce((sum, d) => sum + d.value, 0),
          deals: stageDeals,
        };
      });

    return NextResponse.json({
      // KPIs
      totalOpportunities,
      pipelineCount: pipelineDeals.length,
      onboardingCount: onboardingDeals.length,
      pipelineMargin,
      onboardingMargin,
      winRate,
      wonCount: onboardingDeals.length,
      lostCount: lostDeals.length,
      avgDealMargin,
      // Data completeness
      dataCompleteness: {
        percentage: completePct,
        complete: completeCount,
        total: completenessDeals.length,
        missing: missingFields,
      },
      // Funnel
      funnelStages,
      // Activities (keep existing)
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
