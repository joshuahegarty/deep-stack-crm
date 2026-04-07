import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search");

    const companies = await prisma.company.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { tradingName: { contains: search, mode: "insensitive" } },
              { website: { contains: search, mode: "insensitive" } },
              { industry: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: {
        name: "asc",
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        _count: {
          select: {
            contacts: true,
            deals: true,
          },
        },
      },
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error("Error fetching companies:", error);
    return NextResponse.json(
      { error: "Failed to fetch companies" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      ownerId,
      tradingName,
      registrationNumber,
      vatNumber,
      website,
      linkedIn,
      industry,
      annualRevenue,
      size,
      mainPhone,
      mainEmail,
      addressLine1,
      addressLine2,
      city,
      county,
      postcode,
      country,
      status,
      leadPriority,
      source,
      description,
      ecommercePlatforms,
      currentCouriers,
      parcelsPerWeek,
      marginPerShipment,
      totalWeeklyMargin,
      competitorPricing,
      tags,
    } = body;

    if (!name || !ownerId) {
      return NextResponse.json(
        { error: "Missing required fields: name, ownerId" },
        { status: 400 }
      );
    }

    // Helper: convert empty/missing strings to null for optional fields
    const orNull = (val: unknown): string | null =>
      typeof val === "string" && val.trim() !== "" ? val.trim() : null;

    // Valid enum values
    const validStatus = ["PROSPECT", "QUALIFIED", "ACTIVE_CUSTOMER", "INACTIVE", "CHURNED", "DO_NOT_CONTACT"];
    const validPriority = ["HIGH", "MEDIUM", "LOW"];
    const validSize = ["SOLE_TRADER", "MICRO", "SMALL", "MEDIUM", "LARGE", "ENTERPRISE"];
    const validRevenue = ["UNDER_100K", "FROM_100K_TO_500K", "FROM_500K_TO_1M", "FROM_1M_TO_5M", "FROM_5M_TO_10M", "FROM_10M_TO_50M", "OVER_50M"];

    // Create company with explicit typed fields
    const company = await prisma.company.create({
      data: {
        name: String(name).trim(),
        ownerId: String(ownerId),
        tradingName: orNull(tradingName),
        registrationNumber: orNull(registrationNumber),
        vatNumber: orNull(vatNumber),
        website: orNull(website),
        linkedIn: orNull(linkedIn),
        industry: orNull(industry),
        mainPhone: orNull(mainPhone),
        mainEmail: orNull(mainEmail),
        addressLine1: orNull(addressLine1),
        addressLine2: orNull(addressLine2),
        city: orNull(city),
        county: orNull(county),
        postcode: orNull(postcode),
        country: orNull(country) || "United Kingdom",
        source: orNull(source),
        description: orNull(description),
        ecommercePlatforms: Array.isArray(ecommercePlatforms) ? ecommercePlatforms : [],
        currentCouriers: Array.isArray(currentCouriers) ? currentCouriers : [],
        parcelsPerWeek: parcelsPerWeek ? parseInt(String(parcelsPerWeek)) : null,
        marginPerShipment: marginPerShipment ? parseFloat(String(marginPerShipment)) : null,
        totalWeeklyMargin: totalWeeklyMargin ? parseFloat(String(totalWeeklyMargin)) : null,
        competitorPricing: orNull(competitorPricing),
        ...(status && validStatus.includes(String(status).trim())
          ? { status: String(status).trim() as "PROSPECT" | "QUALIFIED" | "ACTIVE_CUSTOMER" | "INACTIVE" | "CHURNED" | "DO_NOT_CONTACT" }
          : {}),
        ...(leadPriority && validPriority.includes(String(leadPriority).trim())
          ? { leadPriority: String(leadPriority).trim() as "HIGH" | "MEDIUM" | "LOW" }
          : {}),
        ...(size && validSize.includes(String(size).trim())
          ? { size: String(size).trim() as "SOLE_TRADER" | "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE" }
          : {}),
        ...(annualRevenue && validRevenue.includes(String(annualRevenue).trim())
          ? { annualRevenue: String(annualRevenue).trim() as "UNDER_100K" | "FROM_100K_TO_500K" | "FROM_500K_TO_1M" | "FROM_1M_TO_5M" | "FROM_5M_TO_10M" | "FROM_10M_TO_50M" | "OVER_50M" }
          : {}),
      },
    });

    // Handle tags separately — find or create each, then link
    if (tags && Array.isArray(tags) && tags.length > 0) {
      for (const tagName of tags as string[]) {
        const trimmed = String(tagName).trim();
        if (!trimmed) continue;

        const existing = await prisma.tag.findFirst({
          where: { name: { equals: trimmed, mode: "insensitive" } },
        });

        const tagId = existing
          ? existing.id
          : (await prisma.tag.create({ data: { name: trimmed } })).id;

        await prisma.companyTag.create({
          data: { companyId: company.id, tagId },
        });
      }
    }

    // Re-fetch with tags included
    const result = await prisma.company.findFirst({
      where: { id: company.id },
      include: {
        tags: { include: { tag: true } },
      },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Error creating company:", error);
    const message = error instanceof Error ? error.message : "Failed to create company";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
