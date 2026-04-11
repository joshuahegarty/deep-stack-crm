/**
 * GHL → CRM ingestion.
 *
 * We pull OPPORTUNITIES (deals in GHL pipelines) — not raw contacts —
 * and create matching Deal records in the CRM at the same stage. For each
 * opportunity we also upsert a Company and a Contact so the deal has
 * proper relations.
 *
 * Dedup policy:
 *   • Deals are deduped by Deal.externalId (= GHL opportunity id).
 *   • Contacts are deduped by email first, then by Contact.externalId (= GHL contact id).
 *   • Companies are deduped by case-insensitive exact name match.
 *
 * Stage mapping: we match the GHL stage name to the CRM pipeline stage name
 * (case-insensitive). If there is no match, the deal lands in the default
 * "Inbound / New Lead" stage so nothing is silently lost.
 */

import { prisma } from "@/lib/prisma";
import {
  fetchGhlOpportunitiesSince,
  fetchGhlPipelines,
  fetchGhlContactById,
  type GhlContact,
  type GhlOpportunity,
} from "@/lib/ghl-client";

export interface SyncResult {
  ok: boolean;
  fetched: number;
  created: number;
  updated: number;
  skipped: number;
  /**
   * How many CRM deals were deleted because they no longer correspond to
   * a current GHL opportunity (only populated on full sync).
   */
  pruned?: number;
  errors: string[];
  lastSyncAt: string;
  /**
   * GHL stage names that had no matching CRM pipeline stage and fell back
   * to the default stage. Map keyed by "Pipeline > Stage" with count of
   * opportunities affected, so the user can see what needs adding.
   */
  unmappedStages: Record<string, number>;
}

/**
 * Normalise whatever string GHL gives us in `opportunity.source` into a
 * canonical lead-source label so the marketing dashboard can bucket deals
 * consistently. Returns null if no source was supplied.
 */
function normaliseLeadSource(raw?: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  const lower = s.toLowerCase();
  if (lower.includes("lead forensics")) return "Lead Forensics";
  if (lower === "ghl" || lower.includes("gohighlevel") || lower.includes("high level") || lower === "highlevel") return "GoHighLevel";
  if (lower.includes("website") || lower.includes("web form") || lower.includes("webform")) return "Website";
  if (lower.includes("referral")) return "Referral";
  if (lower.includes("linkedin")) return "LinkedIn";
  if (lower.includes("cold") && lower.includes("outreach")) return "Cold Outreach";
  if (lower.includes("email") && lower.includes("campaign")) return "Email Campaign";
  // Keep original casing for anything we don't recognise so it still shows up
  return s;
}

// Common free-email domains — we never create a company from these
const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "live.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

function splitName(
  contact: Partial<GhlContact> | undefined | null
): { firstName: string; lastName: string } {
  if (!contact) return { firstName: "(Unknown)", lastName: "" };
  if (contact.firstName || contact.lastName) {
    return {
      firstName: contact.firstName?.trim() || "(Unknown)",
      lastName: contact.lastName?.trim() || "",
    };
  }
  if (contact.name) {
    const parts = contact.name.trim().split(/\s+/);
    const firstName = parts.shift() || "(Unknown)";
    const lastName = parts.join(" ");
    return { firstName, lastName };
  }
  if (contact.email) {
    const local = contact.email.split("@")[0];
    return { firstName: local || "(Unknown)", lastName: "" };
  }
  return { firstName: "(Unknown)", lastName: "" };
}

function companyNameFromContact(
  contact: Partial<GhlContact> | undefined | null,
  fallback?: string
): string {
  if (contact?.companyName?.trim()) return contact.companyName.trim();
  if (contact?.email) {
    const domain = contact.email.split("@")[1]?.toLowerCase();
    if (domain && !FREE_EMAIL_DOMAINS.has(domain)) {
      const root = domain.split(".")[0] || domain;
      return root
        .split(/[-_]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
    }
  }
  if (fallback?.trim()) return fallback.trim();
  return "(Unknown Company)";
}

async function getDefaultOwnerId(): Promise<string> {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
  });
  if (admin) return admin.id;
  const anyUser = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!anyUser) {
    throw new Error("No users exist in the CRM — cannot assign an owner to GHL leads.");
  }
  return anyUser.id;
}

async function getDefaultStageId(): Promise<string> {
  const byName = await prisma.pipelineStage.findFirst({
    where: { name: { contains: "Inbound", mode: "insensitive" } },
    orderBy: { order: "asc" },
  });
  if (byName) return byName.id;

  const defaultStage = await prisma.pipelineStage.findFirst({ where: { isDefault: true } });
  if (defaultStage) return defaultStage.id;

  const firstStage = await prisma.pipelineStage.findFirst({ orderBy: { order: "asc" } });
  if (!firstStage) {
    throw new Error("No pipeline stages exist — cannot create deals from GHL opportunities.");
  }
  return firstStage.id;
}

/** Resolve the CRM "Lost" stage (isLost flag) so lost GHL opps land correctly. */
async function getLostStageId(): Promise<string | null> {
  const s = await prisma.pipelineStage.findFirst({
    where: { isLost: true },
    orderBy: { order: "asc" },
  });
  return s?.id || null;
}

/** Resolve the CRM "Won" stage (isWon flag) so won GHL opps land correctly. */
async function getWonStageId(): Promise<string | null> {
  const s = await prisma.pipelineStage.findFirst({
    where: { isWon: true },
    orderBy: { order: "asc" },
  });
  return s?.id || null;
}

/**
 * Normalise stage names for matching: lowercase, strip punctuation and
 * collapse whitespace. Means "Follow Up", "Follow-Up", "follow  up" all
 * compare equal — which is what we want when GHL and the CRM have the
 * same stage spelt slightly differently.
 */
function normaliseStageName(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Build a map of GHL pipelineStageId → CRM PipelineStage.id by matching
 * on stage name (case-insensitive, punctuation-insensitive).
 * Also returns a reverse index of GHL stageId → human-readable name so
 * we can report which stages had no match.
 */
async function buildStageMap(): Promise<{
  map: Map<string, string>;
  ghlNames: Map<string, string>;
}> {
  const [ghlPipelines, crmStages] = await Promise.all([
    fetchGhlPipelines(),
    prisma.pipelineStage.findMany(),
  ]);

  const crmByName = new Map<string, string>();
  for (const s of crmStages) crmByName.set(normaliseStageName(s.name), s.id);

  const map = new Map<string, string>();
  const ghlNames = new Map<string, string>();
  for (const pipeline of ghlPipelines) {
    for (const stage of pipeline.stages || []) {
      const match = crmByName.get(normaliseStageName(stage.name));
      if (match) map.set(stage.id, match);
      ghlNames.set(stage.id, `${pipeline.name} > ${stage.name}`);
    }
  }
  return { map, ghlNames };
}

async function findOrCreateCompany(
  contact: Partial<GhlContact> | null,
  ownerId: string,
  fallbackName?: string
): Promise<string> {
  const name = companyNameFromContact(contact, fallbackName);

  const existing = await prisma.company.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (existing) return existing.id;

  const created = await prisma.company.create({
    data: {
      name,
      ownerId,
      status: "PROSPECT",
      source: "GHL",
      website: contact?.website?.trim() || undefined,
      city: contact?.city?.trim() || undefined,
      county: contact?.state?.trim() || undefined,
      postcode: contact?.postalCode?.trim() || undefined,
      country: contact?.country?.trim() || "United Kingdom",
      addressLine1: contact?.address1?.trim() || undefined,
    },
  });
  return created.id;
}

async function findOrCreateContact(
  contact: Partial<GhlContact> | null,
  ghlContactId: string | undefined,
  companyId: string
): Promise<string> {
  const email = contact?.email?.trim().toLowerCase();

  const existing = await prisma.contact.findFirst({
    where: email
      ? {
          OR: [
            { email: { equals: email, mode: "insensitive" } },
            ...(ghlContactId ? [{ externalId: ghlContactId }] : []),
          ],
        }
      : ghlContactId
        ? { externalId: ghlContactId }
        : { id: "__never__" },
  });
  if (existing) {
    // If the existing contact has no company, link it to this one.
    if (!existing.companyId) {
      await prisma.contact.update({
        where: { id: existing.id },
        data: { companyId },
      });
    }
    return existing.id;
  }

  const { firstName, lastName } = splitName(contact);
  const created = await prisma.contact.create({
    data: {
      firstName,
      lastName,
      email: email || undefined,
      mobile: contact?.phone?.trim() || undefined,
      status: "LEAD",
      source: "GHL",
      externalId: ghlContactId || undefined,
      companyId,
    },
  });
  return created.id;
}

/**
 * Ingest a single GHL opportunity. Returns what we did with it.
 */
async function ingestOpportunity(
  opp: GhlOpportunity,
  ownerId: string,
  defaultStageId: string,
  lostStageId: string | null,
  wonStageId: string | null,
  stageMap: Map<string, string>,
  ghlStageNames: Map<string, string>,
  unmapped: Record<string, number>
): Promise<"created" | "updated" | "skipped"> {
  // Opportunity status trumps the pipeline stage: a GHL opportunity flagged
  // "lost" should always land in the Lost CRM stage regardless of which
  // pipeline stage it was parked at; similarly "won" → Go Live.
  // ABANDONED opportunities are filtered out at the sync boundary and must
  // never reach this function.
  const status = (opp.status || "").toLowerCase();
  let stageId: string;
  if (status === "lost" && lostStageId) {
    stageId = lostStageId;
  } else if (status === "won" && wonStageId) {
    stageId = wonStageId;
  } else {
    const mapped = opp.pipelineStageId ? stageMap.get(opp.pipelineStageId) : undefined;
    stageId = mapped || defaultStageId;
    if (!mapped && opp.pipelineStageId) {
      const label = ghlStageNames.get(opp.pipelineStageId) || `(stage ${opp.pipelineStageId})`;
      unmapped[label] = (unmapped[label] || 0) + 1;
    }
  }

  // Resolve contact details — the search endpoint sometimes only gives a contactId
  let contactInfo: Partial<GhlContact> | null = opp.contact || null;
  if (!contactInfo && opp.contactId) {
    contactInfo = await fetchGhlContactById(opp.contactId).catch(() => null);
  }

  // Dedup by opportunity id
  const existingDeal = await prisma.deal.findFirst({
    where: { externalId: opp.id },
  });

  // Use the actual GHL opportunity source when available (e.g. "Lead Forensics",
  // "Website", "Referral") so the marketing dashboard can distinguish channels.
  // Fall back to the generic "GHL" label when GHL doesn't provide one.
  const normalisedSource = normaliseLeadSource(opp.source) || "GoHighLevel";

  if (existingDeal) {
    // Update stage, title and value to reflect GHL's current state
    await prisma.deal.update({
      where: { id: existingDeal.id },
      data: {
        stageId,
        title: opp.name?.trim() || existingDeal.title,
        value: opp.monetaryValue != null ? opp.monetaryValue : existingDeal.value,
        // Back-fill the source on existing deals so historical imports
        // get the proper channel label on next sync.
        source: normalisedSource,
      },
    });
    return "updated";
  }

  const companyId = await findOrCreateCompany(
    contactInfo,
    ownerId,
    opp.name
  );
  const contactId = (contactInfo || opp.contactId)
    ? await findOrCreateContact(contactInfo, opp.contactId, companyId)
    : null;

  const title =
    opp.name?.trim() ||
    (contactInfo ? `${splitName(contactInfo).firstName} ${splitName(contactInfo).lastName}`.trim() : "") ||
    "GHL Opportunity";

  const newDeal = await prisma.deal.create({
    data: {
      title,
      stageId,
      ownerId,
      companyId,
      externalId: opp.id,
      source: normalisedSource,
      value: opp.monetaryValue != null ? opp.monetaryValue : undefined,
      description: `Imported from GHL${opp.source ? ` (source: ${opp.source})` : ""}.`,
      contacts: contactId ? { connect: { id: contactId } } : undefined,
    },
  });

  await prisma.activity.create({
    data: {
      type: "NOTE",
      subject: "Imported from GHL",
      description: `Opportunity imported from GHL${opp.source ? ` (source: ${opp.source})` : ""}.`,
      ownerId,
      contactId: contactId || undefined,
      companyId,
      dealId: newDeal.id,
    },
  });

  return "created";
}

/**
 * Run a sync. Safe to call from an API route or a cron.
 *
 * @param opts.fullSync If true, ignore lastSyncAt and fetch every opportunity
 *   in the GHL location. Use this for the initial backfill.
 */
export async function runGhlSync(
  opts: { fullSync?: boolean } = {}
): Promise<SyncResult> {
  const result: SyncResult = {
    ok: true,
    fetched: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    errors: [],
    lastSyncAt: new Date().toISOString(),
    unmappedStages: {},
  };

  const state = await prisma.integrationState.upsert({
    where: { provider: "ghl" },
    update: {},
    create: { provider: "ghl" },
  });

  try {
    const ownerId = await getDefaultOwnerId();
    const defaultStageId = await getDefaultStageId();
    const lostStageId = await getLostStageId();
    const wonStageId = await getWonStageId();
    const { map: stageMap, ghlNames } = await buildStageMap();

    const since = opts.fullSync ? null : state.lastSyncAt;
    const rawOpportunities = await fetchGhlOpportunitiesSince(since);
    result.fetched = rawOpportunities.length;

    // We ignore ABANDONED opportunities entirely — they're historical
    // non-decisions, not real losses, and must not count in the CRM or
    // affect the win rate. Only won / lost / open statuses are ingested.
    const opportunities = rawOpportunities.filter(
      (o) => (o.status || "").toLowerCase() !== "abandoned"
    );
    const abandonedSkipped = rawOpportunities.length - opportunities.length;
    if (abandonedSkipped > 0) {
      result.skipped += abandonedSkipped;
    }

    for (const opp of opportunities) {
      try {
        const outcome = await ingestOpportunity(
          opp,
          ownerId,
          defaultStageId,
          lostStageId,
          wonStageId,
          stageMap,
          ghlNames,
          result.unmappedStages
        );
        if (outcome === "created") result.created++;
        else if (outcome === "updated") result.updated++;
        else result.skipped++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        result.errors.push(`Opportunity ${opp.id}: ${msg}`);
      }
    }

    // ─── Prune orphans ──────────────────────────────────────────────────
    // On a full sync, any Deal that:
    //   (a) was previously imported from GHL (source="GHL" or has externalId)
    //   (b) no longer appears in the current opportunity fetch
    // is an orphan — the opportunity was deleted in GHL (or never existed).
    // Wipe it so the CRM matches GHL exactly.
    //
    // We ALSO prune "legacy" deals left over from the old contact-based
    // sync (externalId IS NULL AND description starts with "Auto-created
    // from GHL lead") — those never had a GHL opportunity and should not
    // be counted as deals.
    if (opts.fullSync) {
      const fetchedIds = new Set(opportunities.map((o) => o.id));
      result.pruned = 0;

      // (a) Legacy contact-sync deals
      const legacy = await prisma.deal.deleteMany({
        where: {
          externalId: null,
          description: { startsWith: "Auto-created from GHL lead" },
        },
      });
      result.pruned += legacy.count;

      // (b) GHL-sourced deals whose opportunity no longer exists in GHL
      const ghlDeals = await prisma.deal.findMany({
        where: { source: "GHL", externalId: { not: null } },
        select: { id: true, externalId: true },
      });
      const staleIds = ghlDeals
        .filter((d) => d.externalId && !fetchedIds.has(d.externalId))
        .map((d) => d.id);
      if (staleIds.length > 0) {
        const stale = await prisma.deal.deleteMany({
          where: { id: { in: staleIds } },
        });
        result.pruned += stale.count;
      }
    }

    // ─── Recompute company statuses ───────────────────────────────────
    // Rule (from user): if a company has a deal in a Won / Go Live stage
    // it's an ACTIVE_CUSTOMER; if all its deals are in Closed Lost it's
    // INACTIVE; otherwise it stays / becomes PROSPECT. We only touch
    // companies that actually have deals so manually created prospects
    // without any deals aren't affected.
    try {
      const wonStages = await prisma.pipelineStage.findMany({
        where: { isWon: true },
        select: { id: true },
      });
      const lostStages = await prisma.pipelineStage.findMany({
        where: { isLost: true },
        select: { id: true },
      });
      const wonSet = new Set(wonStages.map((s) => s.id));
      const lostSet = new Set(lostStages.map((s) => s.id));

      const companiesWithDeals = await prisma.company.findMany({
        where: { deals: { some: {} } },
        select: {
          id: true,
          status: true,
          deals: { select: { stageId: true } },
        },
      });

      for (const c of companiesWithDeals) {
        const stageIds = c.deals.map((d) => d.stageId);
        const hasWon = stageIds.some((id) => wonSet.has(id));
        const allLost =
          stageIds.length > 0 && stageIds.every((id) => lostSet.has(id));

        let target: "ACTIVE_CUSTOMER" | "INACTIVE" | null = null;
        if (hasWon) target = "ACTIVE_CUSTOMER";
        else if (allLost) target = "INACTIVE";

        if (target && c.status !== target) {
          await prisma.company.update({
            where: { id: c.id },
            data: { status: target },
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push(`Company status refresh: ${msg}`);
    }

    await prisma.integrationState.update({
      where: { provider: "ghl" },
      data: {
        lastSyncAt: new Date(),
        lastSyncOk: result.errors.length === 0,
        lastError: result.errors.length > 0 ? result.errors.slice(0, 3).join(" | ") : null,
        createdCount: { increment: result.created },
        updatedCount: { increment: result.updated },
        skippedCount: { increment: result.skipped },
      },
    });
  } catch (err) {
    result.ok = false;
    const msg = err instanceof Error ? err.message : String(err);
    result.errors.push(msg);
    await prisma.integrationState.update({
      where: { provider: "ghl" },
      data: {
        lastSyncAt: new Date(),
        lastSyncOk: false,
        lastError: msg.slice(0, 500),
      },
    });
  }

  return result;
}
