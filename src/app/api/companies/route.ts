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

    // Build data object, only including optional fields when they have values
    // This avoids sending empty strings or undefined to Prisma for enum fields
    const data: Record<string, unknown> = {
      name: name.trim(),
      ownerId,
      mainPhone: orNull(mainPhone),
      mainEmail: orNull(mainEmail),
      tradingName: orNull(tradingName),
      registrationNumber: orNull(registrationNumber),
      vatNumber: orNull(vatNumber),
      website: orNull(website),
      linkedIn: orNull(linkedIn),
      industry: orNull(industry),
      addressLine1: orNull(addressLine1),
      addressLine2: orNull(addressLine2),
      city: orNull(city),
      county: orNull(county),
      postcode: orNull(postcode),
      country: (typeof country === "string" && country.trim()) ? country.trim() : "United Kingdom",
      source: orNull(source),
      description: orNull(description),
      ecommercePlatforms: ecommercePlatforms || [],
      currentCouriers: currentCouriers || [],
      parcelsPerWeek: parcelsPerWeek ? parseInt(String(parcelsPerWeek)) : null,
      marginPerShipment: marginPerShipment ? parseFloat(String(marginPerShipment)) : null,
      totalWeeklyMargin: totalWeeklyMargin ? parseFloat(String(totalWeeklyMargin)) : null,
      competitorPricing: orNull(competitorPricing),
    };

    // Only set enum fields if they have a valid value — omitting them lets Prisma use defaults
    if (status && typeof status === "string" && status.trim()) {
      data.status = status.trim();
    }
    if (leadPriority && typeof leadPriority === "string" && leadPriority.trim()) {
      data.leadPriority = leadPriority.trim();
    }
    if (size && typeof size === "string" && size.trim()) {
      data.size = size.trim();
    }
    if (annualRevenue && typeof annualRevenue === "string" && annualRevenue.trim()) {
      data.annualRevenue = annualRevenue.trim();
    }

    // Create company first (without tags)
    const company = await prisma.company.create({
      data: data as Parameters<typeof prisma.company.create>[0]["data"],
    });

    // Then handle tags separately — find or create each, then link
    if (tags && Array.isArray(tags) && tags.length > 0) {
      for (const tagName of tags as string[]) {
        const trimmed = tagName.trim();
        if (!trimmed) continue;

        // Find existing tag by name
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
        tags: {
          include: {
            tag: true,
          },
        },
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
