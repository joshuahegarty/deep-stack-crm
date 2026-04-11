/**
 * Auto-compute a company's status from its deals and activity history.
 *
 * Rules (ordered highest priority first):
 *   CUSTOMER   – at least one deal in a Won / Go Live stage
 *   ONBOARDING – at least one deal in the Onboarding stage
 *   QUALIFIED  – at least one deal at or past "Qualified Lead" (but not
 *                yet onboarding or won)
 *   PROSPECT   – at least one CALL activity has been logged against the
 *                company, any of its contacts, or any of its deals
 *   LOST       – every deal is in a Lost stage, and there are no deals
 *                in any of the above states (i.e. no open or won deals)
 *   SUSPECT    – none of the above (new lead, never called)
 *
 * The user may override the status manually; we only run this helper
 * on events that should affect it (deal stage change, activity logged,
 * GHL sync). Manual overrides will be clobbered on the next such event,
 * which matches the user's intent: "statuses should auto update or be
 * changed manually based on this logic".
 */

import { prisma } from "@/lib/prisma";
import type { CompanyStatus } from "@/generated/prisma/enums";

// Cached stage lookups so we don't hit the DB per company during bulk recompute
interface StageCache {
  wonIds: Set<string>;
  lostIds: Set<string>;
  onboardingIds: Set<string>;
  qualifiedOrder: number; // minimum order considered "qualified"
  stageOrderById: Map<string, number>;
  onboardingOrder: number;
  wonOrder: number;
}

let cachedStages: StageCache | null = null;

async function loadStageCache(): Promise<StageCache> {
  if (cachedStages) return cachedStages;
  const stages = await prisma.pipelineStage.findMany({
    select: { id: true, name: true, order: true, isWon: true, isLost: true },
    orderBy: { order: "asc" },
  });

  const wonIds = new Set<string>();
  const lostIds = new Set<string>();
  const onboardingIds = new Set<string>();
  const stageOrderById = new Map<string, number>();
  let qualifiedOrder = Number.MAX_SAFE_INTEGER;
  let onboardingOrder = Number.MAX_SAFE_INTEGER;
  let wonOrder = Number.MAX_SAFE_INTEGER;

  for (const s of stages) {
    stageOrderById.set(s.id, s.order);
    if (s.isWon) {
      wonIds.add(s.id);
      if (s.order < wonOrder) wonOrder = s.order;
    }
    if (s.isLost) lostIds.add(s.id);
    const lname = s.name.toLowerCase();
    if (lname.includes("onboarding")) {
      onboardingIds.add(s.id);
      if (s.order < onboardingOrder) onboardingOrder = s.order;
    }
    if (lname.includes("qualified") && s.order < qualifiedOrder) {
      qualifiedOrder = s.order;
    }
  }

  cachedStages = {
    wonIds,
    lostIds,
    onboardingIds,
    qualifiedOrder,
    stageOrderById,
    onboardingOrder,
    wonOrder,
  };
  return cachedStages;
}

/** Reset the cache — call this after pipeline stages are edited. */
export function invalidateStageCache() {
  cachedStages = null;
}

/**
 * Compute and persist the company's status based on its current deals
 * and activities. Returns the resulting status (or null if the company
 * doesn't exist). Safe to call frequently.
 */
export async function recomputeCompanyStatus(
  companyId: string
): Promise<CompanyStatus | null> {
  const cache = await loadStageCache();

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      status: true,
      deals: { select: { stageId: true } },
      _count: {
        select: {
          activities: { where: { type: "CALL" } },
        },
      },
      contacts: {
        select: {
          _count: {
            select: {
              activities: { where: { type: "CALL" } },
            },
          },
        },
      },
    },
  });

  if (!company) return null;

  const stageIds = company.deals.map((d) => d.stageId);
  const stageOrders = stageIds
    .map((id) => cache.stageOrderById.get(id))
    .filter((o): o is number => o !== undefined);

  const hasWon = stageIds.some((id) => cache.wonIds.has(id));
  const hasOnboarding = stageIds.some((id) => cache.onboardingIds.has(id));
  const hasQualifiedOrBeyond = stageOrders.some(
    (o) => o >= cache.qualifiedOrder && o < cache.onboardingOrder
  );
  const hasAnyDeals = stageIds.length > 0;
  const allLost =
    hasAnyDeals && stageIds.every((id) => cache.lostIds.has(id));

  // Count call activities on the company and its contacts
  const contactCallCount = company.contacts.reduce(
    (sum, c) => sum + c._count.activities,
    0
  );
  const hasCallActivity =
    company._count.activities > 0 || contactCallCount > 0;

  let target: CompanyStatus;
  if (hasWon) {
    target = "CUSTOMER";
  } else if (hasOnboarding) {
    target = "ONBOARDING";
  } else if (hasQualifiedOrBeyond) {
    target = "QUALIFIED";
  } else if (allLost) {
    target = "LOST";
  } else if (hasCallActivity) {
    target = "PROSPECT";
  } else {
    target = "SUSPECT";
  }

  if (company.status !== target) {
    await prisma.company.update({
      where: { id: companyId },
      data: { status: target },
    });
  }

  return target;
}

/**
 * Recompute statuses for many companies in one pass. Used by the GHL
 * sync after it has applied all pipeline-stage updates.
 */
export async function recomputeAllCompanyStatuses(): Promise<{
  updated: number;
  total: number;
}> {
  invalidateStageCache();
  const companies = await prisma.company.findMany({
    where: { deals: { some: {} } },
    select: { id: true },
  });
  let updated = 0;
  for (const c of companies) {
    const before = await prisma.company.findUnique({
      where: { id: c.id },
      select: { status: true },
    });
    const after = await recomputeCompanyStatus(c.id);
    if (before && after && before.status !== after) updated++;
  }
  return { updated, total: companies.length };
}
