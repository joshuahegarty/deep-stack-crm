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

    // Helper: return the string value or undefined (Prisma skips undefined fields)
    const str = (v: unknown): string | undefined =>
      typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;

    // Helper: parse int or undefined
    const int = (v: unknown): number | undefined => {
      if (v === undefined || v === null || v === "") return undefined;
      const n = typeof v === "number" ? v : parseInt(String(v));
      return isNaN(n) ? undefined : n;
    };

    // Helper: parse float or undefined
    const float = (v: unknown): number | undefined => {
      if (v === undefined || v === null || v === "") return undefined;
      const n = typeof v === "number" ? v : parseFloat(String(v));
      return isNaN(n) ? undefined : n;
    };

    // Destructure every field individually — matches how the contact route works.
    // Prisma 7 silently skips undefined fields, so missing optional fields are fine.
    const company = await prisma.company.create({
      data: {
        name: body.name,
        ownerId: body.ownerId,
        tradingName: str(body.tradingName),
        registrationNumber: str(body.registrationNumber),
        vatNumber: str(body.vatNumber),
        website: str(body.website),
        linkedIn: str(body.linkedIn),
        industry: str(body.industry),
        mainPhone: str(body.mainPhone),
        mainEmail: str(body.mainEmail),
        addressLine1: str(body.addressLine1),
        addressLine2: str(body.addressLine2),
        city: str(body.city),
        county: str(body.county),
        postcode: str(body.postcode),
        country: str(body.country),
        source: str(body.source),
        description: str(body.description),
        competitorPricing: str(body.competitorPricing),
        status: str(body.status) as undefined,
        leadPriority: str(body.leadPriority) as undefined,
        size: str(body.size) as undefined,
        annualRevenue: str(body.annualRevenue) as undefined,
        ecommercePlatforms: Array.isArray(body.ecommercePlatforms) && body.ecommercePlatforms.length > 0
          ? body.ecommercePlatforms : undefined,
        currentCouriers: Array.isArray(body.currentCouriers) && body.currentCouriers.length > 0
          ? body.currentCouriers : undefined,
        parcelsPerWeek: int(body.parcelsPerWeek),
        marginPerShipment: float(body.marginPerShipment),
        totalWeeklyMargin: float(body.totalWeeklyMargin),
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
  } catch (error: unknown) {
    console.error("Error creating company:", error);
    let message = "Failed to create company";
    if (error instanceof Error) {
      message = error.message;
    }
    const prismaError = error as Record<string, unknown>;
    return NextResponse.json(
      {
        error: message,
        code: prismaError?.code,
        meta: prismaError?.meta,
        name: prismaError?.name,
      },
      { status: 500 }
    );
  }
}
