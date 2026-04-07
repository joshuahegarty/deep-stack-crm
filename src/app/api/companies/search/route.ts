import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q");

    if (!q || q.trim().length === 0) {
      return NextResponse.json([]);
    }

    const companies = await prisma.company.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { tradingName: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        tradingName: true,
        industry: true,
        city: true,
        status: true,
        size: true,
        leadPriority: true,
        ecommercePlatforms: true,
        parcelsPerWeek: true,
        totalWeeklyMargin: true,
        mainPhone: true,
        mainEmail: true,
      },
      take: 10,
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error("Error searching companies:", error);
    return NextResponse.json(
      { error: "Failed to search companies" },
      { status: 500 }
    );
  }
}
