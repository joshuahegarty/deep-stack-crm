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

    const company = await prisma.company.create({
      data: {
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
        ecommercePlatforms: ecommercePlatforms || [],
        currentCouriers: currentCouriers || [],
        parcelsPerWeek: parcelsPerWeek ? parseInt(parcelsPerWeek) : null,
        marginPerShipment: marginPerShipment ? parseFloat(marginPerShipment) : null,
        totalWeeklyMargin: totalWeeklyMargin ? parseFloat(totalWeeklyMargin) : null,
        competitorPricing,
        ...(tags && tags.length > 0
          ? {
              tags: {
                create: await Promise.all(
                  (tags as string[]).map(async (tagName: string) => {
                    const tag = await prisma.tag.upsert({
                      where: { name: tagName },
                      update: {},
                      create: { name: tagName },
                    });
                    return { tagId: tag.id };
                  })
                ),
              },
            }
          : {}),
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });

    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error("Error creating company:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 }
    );
  }
}
