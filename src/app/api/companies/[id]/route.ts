import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const company = await prisma.company.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
          },
        },
        contacts: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            mobile: true,
            jobTitle: true,
            isPrimaryContact: true,
            isDecisionMaker: true,
            status: true,
          },
        },
        deals: {
          select: {
            id: true,
            title: true,
            value: true,
            demoCompleted: true,
            stage: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        activities: {
          orderBy: {
            createdAt: "desc",
          },
        },
        notes: {
          orderBy: {
            createdAt: "desc",
          },
          include: {
            author: {
              select: {
                name: true,
              },
            },
          },
        },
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

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error fetching company:", error);
    return NextResponse.json(
      { error: "Failed to fetch company" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      name,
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

    // Handle tags separately if provided
    if (tags !== undefined) {
      // Remove existing tags
      await prisma.companyTag.deleteMany({ where: { companyId: id } });

      // Create new tags
      if (tags.length > 0) {
        for (const tagName of tags as string[]) {
          const trimmed = (tagName as string).trim();
          if (!trimmed) continue;
          const existing = await prisma.tag.findFirst({
            where: { name: { equals: trimmed, mode: "insensitive" } },
          });
          const tagId = existing
            ? existing.id
            : (await prisma.tag.create({ data: { name: trimmed } })).id;
          await prisma.companyTag.create({
            data: { companyId: id, tagId },
          });
        }
      }
    }

    const company = await prisma.company.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(tradingName !== undefined && { tradingName }),
        ...(registrationNumber !== undefined && { registrationNumber }),
        ...(vatNumber !== undefined && { vatNumber }),
        ...(website !== undefined && { website }),
        ...(linkedIn !== undefined && { linkedIn }),
        ...(industry !== undefined && { industry }),
        ...(annualRevenue !== undefined && { annualRevenue }),
        ...(size !== undefined && { size }),
        ...(mainPhone !== undefined && { mainPhone }),
        ...(mainEmail !== undefined && { mainEmail }),
        ...(addressLine1 !== undefined && { addressLine1 }),
        ...(addressLine2 !== undefined && { addressLine2 }),
        ...(city !== undefined && { city }),
        ...(county !== undefined && { county }),
        ...(postcode !== undefined && { postcode }),
        ...(country !== undefined && { country }),
        ...(status !== undefined && { status }),
        ...(leadPriority !== undefined && { leadPriority }),
        ...(source !== undefined && { source }),
        ...(description !== undefined && { description }),
        ...(ecommercePlatforms !== undefined && { ecommercePlatforms }),
        ...(currentCouriers !== undefined && { currentCouriers }),
        ...(parcelsPerWeek !== undefined && { parcelsPerWeek: parcelsPerWeek ? parseInt(parcelsPerWeek) : null }),
        ...(marginPerShipment !== undefined && { marginPerShipment: marginPerShipment ? parseFloat(marginPerShipment) : null }),
        ...(totalWeeklyMargin !== undefined && { totalWeeklyMargin: totalWeeklyMargin ? parseFloat(totalWeeklyMargin) : null }),
        ...(competitorPricing !== undefined && { competitorPricing }),
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
          },
        },
        contacts: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            mobile: true,
            jobTitle: true,
            isPrimaryContact: true,
            isDecisionMaker: true,
            status: true,
          },
        },
        deals: {
          select: {
            id: true,
            title: true,
            value: true,
            demoCompleted: true,
            stage: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        activities: {
          orderBy: {
            createdAt: "desc",
          },
        },
        notes: {
          orderBy: {
            createdAt: "desc",
          },
          include: {
            author: {
              select: {
                name: true,
              },
            },
          },
        },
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

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error updating company:", error);
    return NextResponse.json(
      { error: "Failed to update company" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.company.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting company:", error);
    return NextResponse.json(
      { error: "Failed to delete company" },
      { status: 500 }
    );
  }
}
