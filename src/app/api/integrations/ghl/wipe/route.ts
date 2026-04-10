import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Dangerous: wipes ALL deals, contacts, companies, activities, notes,
 * deal stage history, company tags, and resets the GHL sync state so
 * the next full sync starts from scratch.
 *
 * Users, pipeline stages and tags are preserved.
 *
 * Requires ?confirm=YES to actually do the delete.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("confirm") !== "YES") {
    return NextResponse.json(
      { ok: false, error: "Missing confirm=YES query parameter" },
      { status: 400 }
    );
  }

  // Order matters to respect FK constraints
  const [
    dealStageHistory,
    notes,
    activities,
    deals,
    companyTags,
    contacts,
    companies,
  ] = await prisma.$transaction([
    prisma.dealStageHistory.deleteMany({}),
    prisma.note.deleteMany({}),
    prisma.activity.deleteMany({}),
    prisma.deal.deleteMany({}),
    prisma.companyTag.deleteMany({}),
    prisma.contact.deleteMany({}),
    prisma.company.deleteMany({}),
  ]);

  // Reset the GHL sync clock so the next sync pulls everything
  await prisma.integrationState.updateMany({
    where: { provider: "ghl" },
    data: {
      lastSyncAt: null,
      lastSyncOk: true,
      lastError: null,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
    },
  });

  return NextResponse.json({
    ok: true,
    deleted: {
      dealStageHistory: dealStageHistory.count,
      notes: notes.count,
      activities: activities.count,
      deals: deals.count,
      companyTags: companyTags.count,
      contacts: contacts.count,
      companies: companies.count,
    },
  });
}
