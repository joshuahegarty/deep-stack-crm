import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

export async function GET(request: NextRequest) {
  try {
    // ── Get current user session for role-based filtering ──
    const sessionUser = await getSession();
    const isMember = sessionUser?.role === "MEMBER";
    const ownerFilter = isMember && sessionUser?.id ? { ownerId: sessionUser.id } : {};
    const activityOwnerFilter = isMember && sessionUser?.id ? { ownerId: sessionUser.id } : {};

    // ── Fetch all the data we need in parallel ──
    const [
      stages,
      deals,
      recentActivities,
      upcomingActivities,
    ] = await Promise.all([
      prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
      prisma.deal.findMany({
        where: ownerFilter,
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
        where: activityOwnerFilter,
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { owner: true, contact: true, company: true, deal: true },
      }),
      prisma.activity.findMany({
        where: {
          ...activityOwnerFilter,
          dueDate: { gte: new Date(), lte: new Date(Date.now() + 7 * 86400000) },
          completedAt: null,
        },
        orderBy: { dueDate: "asc" },
        include: { owner: true, contact: true, company: true, deal: true },
      }),
    ]);

    // ── Tasks due today and overdue (for the urgent banner) ──
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [overdueTasks, todayTasks] = await Promise.all([
      prisma.activity.findMany({
        where: {
          ...activityOwnerFilter,
          dueDate: { lt: startOfToday },
          completedAt: null,
        },
        orderBy: { dueDate: "asc" },
        include: {
          owner: { select: { name: true } },
          contact: { select: { firstName: true, lastName: true } },
          company: { select: { id: true, name: true } },
          deal: { select: { id: true, title: true, companyId: true } },
        },
      }),
      prisma.activity.findMany({
        where: {
          ...activityOwnerFilter,
          dueDate: { gte: startOfToday, lte: endOfToday },
          completedAt: null,
        },
        orderBy: { dueDate: "asc" },
        include: {
          owner: { select: { name: true } },
          contact: { select: { firstName: true, lastName: true } },
          company: { select: { id: true, name: true } },
          deal: { select: { id: true, title: true, companyId: true } },
        },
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

    // ── Lead Source conversion data (Marketing tab) ──
    const sourceMap: Record<string, { total: number; won: number; lost: number; open: number; totalValue: number; wonValue: number; deals: Array<{ id: string; title: string; companyName: string; value: number; stageName: string; isWon: boolean; isLost: boolean }> }> = {};

    deals.forEach((d) => {
      const source = d.company?.source || "Unknown";
      if (!sourceMap[source]) {
        sourceMap[source] = { total: 0, won: 0, lost: 0, open: 0, totalValue: 0, wonValue: 0, deals: [] };
      }
      const entry = sourceMap[source];
      const val = d.value ? parseFloat(String(d.value)) : 0;
      entry.total++;
      entry.totalValue += val;

      const isWon = onboardingStageIds.has(d.stageId);
      const isLost = lostStageIds.has(d.stageId);

      if (isWon) { entry.won++; entry.wonValue += val; }
      else if (isLost) { entry.lost++; }
      else { entry.open++; }

      entry.deals.push({
        id: d.id,
        title: d.title,
        companyName: d.company?.name || d.title,
        value: val,
        stageName: d.stage.name,
        isWon,
        isLost,
      });
    });

    const leadSources = Object.entries(sourceMap)
      .map(([source, data]) => ({
        source,
        ...data,
        conversionRate: data.won + data.lost > 0
          ? (data.won / (data.won + data.lost)) * 100
          : null, // null = no decided deals yet
      }))
      .sort((a, b) => b.total - a.total);

    // ── Stuck Deals data (Stuck Deals tab) ──
    // Group stages by keyword for the 4 stuck categories
    const stuckGroups = [
      { key: "Pricing", keywords: ["pricing required", "pricing sent", "pricing request"], colour: "#8b5cf6", threshold: 7 },
      { key: "Demo", keywords: ["demo booked", "demo completed"], colour: "#ef4444", threshold: 7 },
      { key: "Account Form", keywords: ["account form sent", "account form"], colour: "#06b6d4", threshold: 7 },
      { key: "Follow-Up", keywords: ["follow up", "follow-up", "active follow up", "active follow-up"], colour: "#f59e0b", threshold: 7 },
    ];

    // Fetch stage history for time-in-stage calculation
    const stageHistoryAll = await prisma.dealStageHistory.findMany({
      orderBy: { createdAt: "asc" },
      select: { dealId: true, toStageId: true, createdAt: true },
    });

    // Build a lookup: dealId -> latest move to current stage timestamp
    const lastMoveToStage: Record<string, Date> = {};
    stageHistoryAll.forEach((h) => {
      // Keep overwriting — the last entry for each deal+stage is the most recent
      lastMoveToStage[`${h.dealId}:${h.toStageId}`] = h.createdAt;
    });

    const stuckDeals = stuckGroups.map((group) => {
      // Find matching stage IDs
      const matchingStageIds = stages
        .filter((s) => group.keywords.some((kw) => s.name.toLowerCase().includes(kw)))
        .map((s) => s.id);

      // Find deals in these stages
      const dealsInGroup = allOpenDeals
        .filter((d) => matchingStageIds.includes(d.stageId))
        .map((d) => {
          // Calculate days in stage from history, fall back to updatedAt/createdAt
          const historyKey = `${d.id}:${d.stageId}`;
          const stageEnteredAt = lastMoveToStage[historyKey] || d.updatedAt || d.createdAt;
          const daysInStage = Math.max(0, Math.floor((Date.now() - new Date(stageEnteredAt).getTime()) / 86400000));

          return {
            id: d.id,
            title: d.title,
            companyName: d.company?.name || d.title,
            value: d.value ? parseFloat(String(d.value)) : 0,
            stageName: d.stage.name,
            ownerName: d.owner?.name || "—",
            daysInStage,
            stageEnteredAt,
          };
        })
        .filter((d) => d.daysInStage >= group.threshold)
        .sort((a, b) => b.daysInStage - a.daysInStage);

      return {
        key: group.key,
        colour: group.colour,
        threshold: group.threshold,
        stuckCount: dealsInGroup.length,
        deals: dealsInGroup,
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
      // Marketing — lead sources
      leadSources,
      // Stuck deals
      stuckDeals,
      // Activities (keep existing)
      recentActivities,
      upcomingActivities,
      // Urgent tasks
      overdueTasks,
      todayTasks,
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats" },
      { status: 500 }
    );
  }
}
