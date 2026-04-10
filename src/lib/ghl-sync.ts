/**
 * GHL → CRM ingestion.
 *
 * Pull new contacts from GHL and create them as Leads in the CRM.
 * Each incoming contact becomes:
 *   1. A Company (auto-created, derived from `companyName` if present,
 *      otherwise from the email domain).
 *   2. A Contact linked to that Company.
 *
 * Dedup policy: if a contact with the same email already exists, we do NOT
 * create a new record. Instead we log an Activity against the existing
 * contact so the user can see that GHL sent another lead for this person.
 */

import { prisma } from "@/lib/prisma";
import { fetchGhlContactsSince, type GhlContact } from "@/lib/ghl-client";

export interface SyncResult {
  ok: boolean;
  fetched: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  lastSyncAt: string;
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

function splitName(contact: GhlContact): { firstName: string; lastName: string } {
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

function companyNameFromContact(contact: GhlContact): string {
  if (contact.companyName?.trim()) return contact.companyName.trim();
  if (contact.email) {
    const domain = contact.email.split("@")[1]?.toLowerCase();
    if (domain && !FREE_EMAIL_DOMAINS.has(domain)) {
      // Turn "acme-logistics.co.uk" into "Acme Logistics"
      const root = domain.split(".")[0] || domain;
      return root
        .split(/[-_]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
    }
  }
  return "(Unknown Company)";
}

async function getDefaultOwnerId(): Promise<string> {
  // Use the first ADMIN as the owner of GHL leads, falling back to any user.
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

async function getInboundStageId(): Promise<string> {
  // Prefer an explicitly-named Inbound stage, then the default stage,
  // then the lowest-order stage as a last resort.
  const byName = await prisma.pipelineStage.findFirst({
    where: { name: { contains: "Inbound", mode: "insensitive" } },
    orderBy: { order: "asc" },
  });
  if (byName) return byName.id;

  const defaultStage = await prisma.pipelineStage.findFirst({
    where: { isDefault: true },
  });
  if (defaultStage) return defaultStage.id;

  const firstStage = await prisma.pipelineStage.findFirst({
    orderBy: { order: "asc" },
  });
  if (!firstStage) {
    throw new Error("No pipeline stages exist — cannot create a deal for a new GHL lead.");
  }
  return firstStage.id;
}

async function findOrCreateCompany(
  contact: GhlContact,
  ownerId: string
): Promise<string> {
  const name = companyNameFromContact(contact);

  // Try matching by exact name (case-insensitive)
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
      website: contact.website?.trim() || undefined,
      city: contact.city?.trim() || undefined,
      county: contact.state?.trim() || undefined,
      postcode: contact.postalCode?.trim() || undefined,
      country: contact.country?.trim() || "United Kingdom",
      addressLine1: contact.address1?.trim() || undefined,
    },
  });
  return created.id;
}

/**
 * Ingest a single GHL contact. Returns what we did with it.
 */
async function ingestContact(
  contact: GhlContact,
  ownerId: string,
  inboundStageId: string
): Promise<"created" | "skipped"> {
  const email = contact.email?.trim().toLowerCase();

  // Look for an existing contact by email first, then by GHL external id.
  const existing = await prisma.contact.findFirst({
    where: email
      ? { OR: [{ email: { equals: email, mode: "insensitive" } }, { externalId: contact.id }] }
      : { externalId: contact.id },
  });

  if (existing) {
    // Dedup: log an activity rather than creating anything new.
    await prisma.activity.create({
      data: {
        type: "NOTE",
        subject: "Duplicate lead received from GHL",
        description: `GHL sent another lead for this contact on ${new Date().toLocaleDateString("en-GB")}. Original tags: ${(contact.tags || []).join(", ") || "none"}. Source: ${contact.source || "GHL"}.`,
        ownerId,
        contactId: existing.id,
        companyId: existing.companyId || undefined,
      },
    });
    return "skipped";
  }

  // Create Company + Contact
  const companyId = await findOrCreateCompany(contact, ownerId);
  const { firstName, lastName } = splitName(contact);

  const newContact = await prisma.contact.create({
    data: {
      firstName,
      lastName,
      email: email || undefined,
      mobile: contact.phone?.trim() || undefined,
      status: "LEAD",
      source: "GHL",
      externalId: contact.id,
      companyId,
    },
  });

  // Create a Deal in the Inbound Leads stage so the new lead shows up in
  // the sales pipeline immediately.
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  const dealTitle = `${company?.name || "New Lead"} — ${firstName} ${lastName}`.trim();
  const newDeal = await prisma.deal.create({
    data: {
      title: dealTitle,
      stageId: inboundStageId,
      ownerId,
      companyId,
      description: `Auto-created from GHL lead${contact.source ? ` (source: ${contact.source})` : ""}.`,
      contacts: { connect: { id: newContact.id } },
    },
  });

  // Log arrival as an activity so it shows up on the timeline
  await prisma.activity.create({
    data: {
      type: "NOTE",
      subject: "New lead imported from GHL",
      description: `Lead arrived via GHL${contact.source ? ` (source: ${contact.source})` : ""}.${(contact.tags || []).length ? ` Tags: ${(contact.tags || []).join(", ")}.` : ""}`,
      ownerId,
      contactId: newContact.id,
      companyId,
      dealId: newDeal.id,
    },
  });

  return "created";
}

/**
 * Run a sync. Safe to call from an API route or a cron.
 *
 * @param opts.fullSync If true, ignore lastSyncAt and fetch every contact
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
  };

  const state = await prisma.integrationState.upsert({
    where: { provider: "ghl" },
    update: {},
    create: { provider: "ghl" },
  });

  try {
    const ownerId = await getDefaultOwnerId();
    const inboundStageId = await getInboundStageId();
    const since = opts.fullSync ? null : state.lastSyncAt;
    const contacts = await fetchGhlContactsSince(since);
    result.fetched = contacts.length;

    for (const ghlContact of contacts) {
      try {
        const outcome = await ingestContact(ghlContact, ownerId, inboundStageId);
        if (outcome === "created") result.created++;
        else result.skipped++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        result.errors.push(`Contact ${ghlContact.id}: ${msg}`);
      }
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
