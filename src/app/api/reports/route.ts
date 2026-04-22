import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/get-session";

export async function GET(request: NextRequest) {
  try {
    const sessionUser = await getSession();
    const isMember = sessionUser?.role === "MEMBER";
    const ownerFilter = isMember && sessionUser?.id ? { ownerId: sessionUser.id } : {};

    const [stages, deals, users, stageHistory] = await Promise.all([
      prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
      prisma.deal.findMany({
        where: ownerFilter,
        include: {
          stage: true,
          company: { select: { name: true } },
          owner: { select: { id: true, name: true } },
        },
      }),
      prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, name: true, role: true },
      }),
      prisma.dealStageHistory.findMany({
        orderBy: { createdAt: "asc" },
        select: { dealId: true, fromStageId: true, toStageId: true, createdAt: true },
      }),
    ]);

    // ── Classify stages ──
    const onboardingKeywords = ["assigned to onboarding", "go live date set", "go live"];
    const lostKeywords = ["lost"];
    const onboardingStageIds = new Set<string>();
    const lostStageIds = new Set<string>();

    stages.forEach((s) => {
      const lower = s.name.toLowerCase();
      if (s.isWon || onboardingKeywords.some((kw) => lower.includes(kw))) onboardingStageIds.add(s.id);
      if (s.isLost || lostKeywords.some((kw) => lower === kw || lower.includes("closed " + kw))) lostStageIds.add(s.id);
    });

    // ══════════════════════════════════════════════════════
    // 1. WEIGHTED FORECAST — by month, using stage probability
    // ══════════════════════════════════════════════════════
    const openDeals = deals.filter((d) => !lostStageIds.has(d.stageId));
    const now = new Date();

    // Build 6-month forecast buckets
    const forecastMonths: Array<{
      month: string; // "Apr 2026"
      monthKey: string; // "2026-04"
      totalValue: number;
      weightedValue: number;
      dealCount: number;
      deals: Array<{
        id: string;
        title: string;
        companyName: string;
        value: number;
        weightedValue: number;
        stageName: string;
        probability: number;
        ownerName: string;
        expectedCloseDate: string | null;
      }>;
    }> = [];

    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const monthLabel = d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
      forecastMonths.push({
        month: monthLabel,
        monthKey,
        totalValue: 0,
        weightedValue: 0,
        dealCount: 0,
        deals: [],
      });
    }

    // "No date" bucket for deals without expectedCloseDate
    const noDateBucket = {
      month: "No Close Date",
      monthKey: "none",
      totalValue: 0,
      weightedValue: 0,
      dealCount: 0,
      deals: [] as typeof forecastMonths[0]["deals"],
    };

    openDeals.forEach((deal) => {
      const val = deal.value ? parseFloat(String(deal.value)) : 0;
      const prob = deal.stage.probability ?? 50;
      const weighted = (val * prob) / 100;
      const dealData = {
        id: deal.id,
        title: deal.title,
        companyName: deal.company?.name || deal.title,
        value: val,
        weightedValue: weighted,
        stageName: deal.stage.name,
        probability: prob,
        ownerName: deal.owner?.name || "—",
        expectedCloseDate: deal.expectedCloseDate?.toISOString() || null,
      };

      if (!deal.expectedCloseDate) {
        noDateBucket.totalValue += val;
        noDateBucket.weightedValue += weighted;
        noDateBucket.dealCount++;
        noDateBucket.deals.push(dealData);
        return;
      }

      const closeDate = new Date(deal.expectedCloseDate);
      const closeKey = `${closeDate.getFullYear()}-${String(closeDate.getMonth() + 1).padStart(2, "0")}`;
      const bucket = forecastMonths.find((m) => m.monthKey === closeKey);

      if (bucket) {
        bucket.totalValue += val;
        bucket.weightedValue += weighted;
        bucket.dealCount++;
        bucket.deals.push(dealData);
      } else if (closeDate < now) {
        // Overdue — put in current month
        forecastMonths[0].totalValue += val;
        forecastMonths[0].weightedValue += weighted;
        forecastMonths[0].dealCount++;
        forecastMonths[0].deals.push(dealData);
      }
      // Beyond 6 months — ignore for forecast
    });

    // Totals
    const forecastTotalValue = forecastMonths.reduce((s, m) => s + m.totalValue, 0) + noDateBucket.totalValue;
    const forecastWeightedValue = forecastMonths.reduce((s, m) => s + m.weightedValue, 0) + noDateBucket.weightedValue;

    // ══════════════════════════════════════════════════════
    // 2. PIPELINE BY REP
    // ══════════════════════════════════════════════════════
    const repMap: Record<string, {
      id: string; name: string; dealCount: number; totalValue: number;
      weightedValue: number; wonCount: number; lostCount: number; wonValue: number;
    }> = {};

    deals.forEach((deal) => {
      const ownerId = deal.owner?.id || "unknown";
      const ownerName = deal.owner?.name || "Unassigned";
      if (!repMap[ownerId]) {
        repMap[ownerId] = { id: ownerId, name: ownerName, dealCount: 0, totalValue: 0, weightedValue: 0, wonCount: 0, lostCount: 0, wonValue: 0 };
      }
      const entry = repMap[ownerId];
      const val = deal.value ? parseFloat(String(deal.value)) : 0;
      entry.dealCount++;
      entry.totalValue += val;

      if (onboardingStageIds.has(deal.stageId)) {
        entry.wonCount++;
        entry.wonValue += val;
      } else if (lostStageIds.has(deal.stageId)) {
        entry.lostCount++;
      } else {
        entry.weightedValue += (val * (deal.stage.probability ?? 50)) / 100;
      }
    });

    const pipelineByRep = Object.values(repMap).sort((a, b) => b.totalValue - a.totalValue);

    // ══════════════════════════════════════════════════════
    // 3. CONVERSION RATES BY STAGE
    // ══════════════════════════════════════════════════════
    // For each stage, what % of deals that entered it progressed to the next stage
    const stageConversion = stages
      .filter((s) => !s.isWon && !s.isLost)
      .map((stage) => {
        // Deduplicate: only count the FIRST move into/out of each stage per deal.
        // Fixes the bug where bouncing a deal back and forth inflated counts
        // (e.g. "3 of 1 = 300%").
        const uniqueEntered = new Set(
          stageHistory.filter((h) => h.toStageId === stage.id).map((h) => h.dealId)
        );
        const uniqueLeft = new Set(
          stageHistory.filter((h) => h.fromStageId === stage.id).map((h) => h.dealId)
        );
        const enteredThis = uniqueEntered.size;
        const leftThis = uniqueLeft.size;
        const currentlyHere = openDeals.filter((d) => d.stageId === stage.id).length;
        const progressionRate = enteredThis > 0 ? Math.round((leftThis / enteredThis) * 100) : 0;

        return {
          id: stage.id,
          name: stage.name,
          order: stage.order,
          colour: stage.colour,
          probability: stage.probability,
          entered: enteredThis,
          progressed: leftThis,
          currentCount: currentlyHere,
          progressionRate,
        };
      });

    // ══════════════════════════════════════════════════════
    // 4. DEAL VELOCITY — average days from creation to win/close
    // ══════════════════════════════════════════════════════
    const wonDeals = deals.filter((d) => onboardingStageIds.has(d.stageId) && d.closedAt);
    const avgDaysToWin = wonDeals.length > 0
      ? Math.round(wonDeals.reduce((sum, d) => {
          const days = (new Date(d.closedAt!).getTime() - new Date(d.createdAt).getTime()) / 86400000;
          return sum + days;
        }, 0) / wonDeals.length)
      : 0;

    const lostDealsList = deals.filter((d) => lostStageIds.has(d.stageId) && d.closedAt);
    const avgDaysToLost = lostDealsList.length > 0
      ? Math.round(lostDealsList.reduce((sum, d) => {
          const days = (new Date(d.closedAt!).getTime() - new Date(d.createdAt).getTime()) / 86400000;
          return sum + days;
        }, 0) / lostDealsList.length)
      : 0;

    // Average time in each stage (from stage history)
    const stageTimeMap: Record<string, number[]> = {};
    const dealHistoryMap: Record<string, typeof stageHistory> = {};
    stageHistory.forEach((h) => {
      if (!dealHistoryMap[h.dealId]) dealHistoryMap[h.dealId] = [];
      dealHistoryMap[h.dealId].push(h);
    });

    Object.values(dealHistoryMap).forEach((history) => {
      for (let i = 0; i < history.length - 1; i++) {
        const stageId = history[i].toStageId;
        const days = (new Date(history[i + 1].createdAt).getTime() - new Date(history[i].createdAt).getTime()) / 86400000;
        if (!stageTimeMap[stageId]) stageTimeMap[stageId] = [];
        stageTimeMap[stageId].push(days);
      }
    });

    const stageVelocity = stages
      .filter((s) => !s.isWon && !s.isLost)
      .map((s) => {
        const times = stageTimeMap[s.id] || [];
        const avg = times.length > 0 ? Math.round((times.reduce((a, b) => a + b, 0) / times.length) * 10) / 10 : 0;
        return {
          id: s.id,
          name: s.name,
          order: s.order,
          colour: s.colour,
          avgDays: avg,
          sampleCount: times.length,
        };
      });

    return NextResponse.json({
      forecast: {
        months: forecastMonths,
        noDate: noDateBucket,
        totalValue: forecastTotalValue,
        weightedValue: forecastWeightedValue,
      },
      pipelineByRep,
      stageConversion,
      velocity: {
        avgDaysToWin,
        avgDaysToLost,
        byStage: stageVelocity,
      },
    });
  } catch (error) {
    console.error("Error generating reports:", error);
    return NextResponse.json({ error: "Failed to generate reports" }, { status: 500 });
  }
}
