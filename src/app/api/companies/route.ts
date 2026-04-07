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

    if (!body.name || !body.ownerId) {
      return NextResponse.json(
        { error: "Missing required fields: name, ownerId" },
        { status: 400 }
      );
    }

    // Extract tags before creating — handled separately
    const tagNames: string[] = Array.isArray(body.tags) ? body.tags : [];

    // Build explicit create data — only include fields that were sent
    const company = await prisma.company.create({
      data: {
        name: body.name,
        ownerId: body.ownerId,
        ...(body.tradingName ? { tradingName: body.tradingName } : {}),
        ...(body.registrationNumber ? { registrationNumber: body.registrationNumber } : {}),
        ...(body.vatNumber ? { vatNumber: body.vatNumber } : {}),
        ...(body.website ? { website: body.website } : {}),
        ...(body.linkedIn ? { linkedIn: body.linkedIn } : {}),
        ...(body.industry ? { industry: body.industry } : {}),
        ...(body.annualRevenue ? { annualRevenue: body.annualRevenue } : {}),
        ...(body.size ? { size: body.size } : {}),
        ...(body.mainPhone ? { mainPhone: body.mainPhone } : {}),
        ...(body.mainEmail ? { mainEmail: body.mainEmail } : {}),
        ...(body.addressLine1 ? { addressLine1: body.addressLine1 } : {}),
        ...(body.addressLine2 ? { addressLine2: body.addressLine2 } : {}),
        ...(body.city ? { city: body.city } : {}),
        ...(body.county ? { county: body.county } : {}),
        ...(body.postcode ? { postcode: body.postcode } : {}),
        ...(body.country ? { country: body.country } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.leadPriority ? { leadPriority: body.leadPriority } : {}),
        ...(body.source ? { source: body.source } : {}),
        ...(body.description ? { description: body.description } : {}),
        ...(body.competitorPricing ? { competitorPricing: body.competitorPricing } : {}),
        ...(Array.isArray(body.ecommercePlatforms) && body.ecommercePlatforms.length > 0
          ? { ecommercePlatforms: body.ecommercePlatforms }
          : {}),
        ...(Array.isArray(body.currentCouriers) && body.currentCouriers.length > 0
          ? { currentCouriers: body.currentCouriers }
          : {}),
        ...(body.parcelsPerWeek
          ? { parcelsPerWeek: typeof body.parcelsPerWeek === "number" ? body.parcelsPerWeek : parseInt(body.parcelsPerWeek) }
          : {}),
        ...(body.marginPerShipment
          ? { marginPerShipment: typeof body.marginPerShipment === "number" ? body.marginPerShipment : parseFloat(body.marginPerShipment) }
          : {}),
        ...(body.totalWeeklyMargin
          ? { totalWeeklyMargin: typeof body.totalWeeklyMargin === "number" ? body.totalWeeklyMargin : parseFloat(body.totalWeeklyMargin) }
          : {}),
      },
    });

    // Handle tags separately
    for (const tagName of tagNames) {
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

    // Re-fetch with tags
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
