import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

/**
 * Resolve the ?period=... query into a concrete [from, to] window.
 *
 *   day      — today 00:00 → now
 *   week     — start of this week (Monday 00:00) → now
 *   month    — start of this calendar month → now
 *   quarter  — start of this calendar quarter → now
 *   custom   — use ?from=ISO&to=ISO (both required)
 */
function resolveDateRange(
  period: string,
  fromParam: string | null,
  toParam: string | null
): { from: Date; to: Date; period: string } {
  const now = new Date();
  const to = new Date(now);

  if (period === "custom" && fromParam && toParam) {
    const from = new Date(fromParam);
    const customTo = new Date(toParam);
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(customTo.getTime())) {
      return { from, to: customTo, period: "custom" };
    }
  }

  const from = new Date(now);
  from.setHours(0, 0, 0, 0);

  if (period === "day") {
    // already today 00:00
  } else if (period === "week") {
    // ISO week: Monday as start of week
    const day = from.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? 6 : day - 1;
    from.setDate(from.getDate() - diff);
  } else if (period === "quarter") {
    const qMonth = Math.floor(from.getMonth() / 3) * 3;
    from.setMonth(qMonth, 1);
  } else {
    // default: month
    from.setDate(1);
  }

  const resolvedPeriod =
    period === "day" || period === "week" || period === "quarter" || period === "custom"
      ? period
      : "month";

  return { from, to, period: resolvedPeriod };
}

export async function GET(request: NextRequest) {
  try {
    // ── Get current user session for role-based filtering ──
    // Only ADMINs see every deal/activity. MEMBERs and MANAGERs see only
    // their own — the dashboard + pipeline are per-rep views for everyone
    // except admins.
    const sessionUser = await getSession();
    const isAdmin = sessionUser?.role === "ADMIN";
    const ownerFilter = !isAdmin && sessionUser?.id ? { ownerId: sessionUser.id } : {};
    const activityOwnerFilter = !isAdmin && sessionUser?.id ? { ownerId: sessionUser.id } : {};

    // ── Parse period filter for Go Live KPI ──
    const { searchParams } = new URL(request.url);
    const { from: periodFrom, to: periodTo, period } = resolveDateRange(
      searchParams.get("period") || "month",
      searchParams.get("from"),
      searchParams.get("to")
    );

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
    // Go Live = the "won" stage; surfaced as a period-filtered KPI, NOT in
    //   the funnel (because it's a historic event, not a current state).
    // Long Term Revisit = parked leads; hidden from dashboard entirely.
    // Lost = terminal state; excluded from open/pipeline counts.
    // Onboarding = "Assigned to Onboarding" / "Go Live Date Set" — these are
    //   still in-progress states so they stay in the funnel.
    const onboardingKeywords = ["assigned to onboarding", "go live date set"];
    const lostKeywords = ["lost"];
    const longTermRevisitKeywords = ["long term revisit"];

    const onboardingStageIds = new Set<string>();
    const goLiveStageIds = new Set<string>();
    const lostStageIds = new Set<string>();
    const longTermRevisitStageIds = new Set<string>();

    stages.forEach((s) => {
      const lower = s.name.toLowerCase();
      if (s.isWon || lower === "go live") {
        goLiveStageIds.add(s.id);
      } else if (onboardingKeywords.some((kw) => lower.includes(kw))) {
        onboardingStageIds.add(s.id);
      }
      if (s.isLost || lostKeywords.some((kw) => lower === kw || lower.includes("closed " + kw))) {
        lostStageIds.add(s.id);
      }
      if (longTermRevisitKeywords.some((kw) => lower.includes(kw))) {
        longTermRevisitStageIds.add(s.id);
      }
    });

    // Stages hidden from the dashboard snapshot: Long Term Revisit + Go Live
    // (Go Live is tracked via the period-filtered KPI below.)
    const hiddenFromFunnel = new Set<string>([
      ...longTermRevisitStageIds,
      ...goLiveStageIds,
    ]);

    // ── Categorise deals ──
    // Long Term Revisit and Go Live are excluded from every dashboard count —
    // the former is parked, the latter is tracked via the period-filtered KPI.
    const allOpenDeals = deals.filter(
      (d) =>
        !lostStageIds.has(d.stageId) &&
        !longTermRevisitStageIds.has(d.stageId) &&
        !goLiveStageIds.has(d.stageId)
    );
    const onboardingDeals = deals.filter((d) =>
      onboardingStageIds.has(d.stageId)
    );
    const lostDeals = deals.filter((d) => lostStageIds.has(d.stageId));
    const pipelineDeals = deals.filter(
      (d) =>
        !onboardingStageIds.has(d.stageId) &&
        !lostStageIds.has(d.stageId) &&
        !longTermRevisitStageIds.has(d.stageId) &&
        !goLiveStageIds.has(d.stageId)
    );

    // ── KPI calculations ──
    const sumValue = (list: typeof deals) =>
      list.reduce((s, d) => s + (d.value ? parseFloat(String(d.value)) : 0), 0);

    const totalOpportunities = allOpenDeals.length;
    const pipelineMargin = sumValue(pipelineDeals);
    const onboardingMargin = sumValue(onboardingDeals);

    // ── Go Live in period ──
    // Count distinct deals that moved INTO a Go Live stage between periodFrom
    // and periodTo. We use DealStageHistory as the source of truth so historic
    // go-lives stay accurate even if the deal later moves again. As a fallback
    // (in case no stage history exists, e.g. freshly imported from GHL) we
    // also include deals currently in Go Live whose updatedAt lies in range.
    let goLiveDealIds = new Set<string>();
    if (goLiveStageIds.size > 0) {
      const goLiveMoves = await prisma.dealStageHistory.findMany({
        where: {
          toStageId: { in: Array.from(goLiveStageIds) },
          createdAt: { gte: periodFrom, lte: periodTo },
        },
        select: { dealId: true },
      });
      goLiveDealIds = new Set(goLiveMoves.map((m) => m.dealId));

      // Fallback for deals imported directly into Go Live (no history row yet)
      deals.forEach((d) => {
        if (
          goLiveStageIds.has(d.stageId) &&
          d.updatedAt >= periodFrom &&
          d.updatedAt <= periodTo
        ) {
          goLiveDealIds.add(d.id);
        }
      });
    }

    const goLiveDealsInPeriod = deals.filter((d) => goLiveDealIds.has(d.id));
    const goLiveCountInPeriod = goLiveDealIds.size;
    const goLiveMarginInPeriod = sumValue(goLiveDealsInPeriod);

    // Win rate: deals gone live in period / (gone live in period + lost in period)
    // Lost in period: same DealStageHistory technique
    let lostInPeriodCount = 0;
    if (lostStageIds.size > 0) {
      const lostMoves = await prisma.dealStageHistory.findMany({
        where: {
          toStageId: { in: Array.from(lostStageIds) },
          createdAt: { gte: periodFrom, lte: periodTo },
        },
        select: { dealId: true },
      });
      const lostIds = new Set(lostMoves.map((m) => m.dealId));
      // Fallback: lost deals whose updatedAt is in range
      deals.forEach((d) => {
        if (
          lostStageIds.has(d.stageId) &&
          d.updatedAt >= periodFrom &&
          d.updatedAt <= periodTo
        ) {
          lostIds.add(d.id);
        }
      });
      lostInPeriodCount = lostIds.size;
    }

    const decidedInPeriod = goLiveCountInPeriod + lostInPeriodCount;
    const winRate = decidedInPeriod > 0
      ? (goLiveCountInPeriod / decidedInPeriod) * 100
      : 0;

    // Average deal margin from deals that went live in the period
    const avgDealMargin = goLiveCountInPeriod > 0
      ? goLiveMarginInPeriod / goLiveCountInPeriod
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
    // Exclude Lost, Long Term Revisit and Go Live — they're either terminal
    // or tracked separately.
    const funnelStages = stages
      .filter((s) => !lostStageIds.has(s.id) && !hiddenFromFunnel.has(s.id))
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
      // Skip parked leads — they distort conversion stats
      if (longTermRevisitStageIds.has(d.stageId)) return;

      // Prefer the deal's own source (captured from GHL opportunity.source,
      // e.g. "Lead Forensics" vs "GoHighLevel") over the company record which
      // is always just "GHL" for imported leads.
      const source = d.source || d.company?.source || "Unknown";
      if (!sourceMap[source]) {
        sourceMap[source] = { total: 0, won: 0, lost: 0, open: 0, totalValue: 0, wonValue: 0, deals: [] };
      }
      const entry = sourceMap[source];
      const val = d.value ? parseFloat(String(d.value)) : 0;
      entry.total++;
      entry.totalValue += val;

      const isWon = goLiveStageIds.has(d.stageId);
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
      // Period filter info
      period: {
        key: period,
        from: periodFrom.toISOString(),
        to: periodTo.toISOString(),
      },
      // KPIs
      totalOpportunities,
      pipelineCount: pipelineDeals.length,
      onboardingCount: onboardingDeals.length,
      pipelineMargin,
      onboardingMargin,
      // Go Live — period-filtered
      goLiveCount: goLiveCountInPeriod,
      goLiveMargin: goLiveMarginInPeriod,
      lostInPeriodCount,
      winRate,
      wonCount: goLiveCountInPeriod,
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
