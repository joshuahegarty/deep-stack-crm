import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contact = await prisma.contact.findUnique({
      where: { id },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            website: true,
            industry: true,
            city: true,
            status: true,
            deals: {
              select: {
                id: true,
                title: true,
                value: true,
                stage: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        activities: {
          orderBy: {
            createdAt: "desc",
          },
          take: 20,
        },
        notes: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    return NextResponse.json(contact);
  } catch (error) {
    console.error("Error fetching contact:", error);
    return NextResponse.json(
      { error: "Failed to fetch contact" },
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
      firstName,
      lastName,
      email,
      mobile,
      directPhone,
      jobTitle,
      department,
      linkedIn,
      photoUrl,
      isPrimaryContact,
      isDecisionMaker,
      status,
      lastContactedAt,
      companyId,
    } = body;

    const contact = await prisma.contact.update({
      where: { id },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(email !== undefined && { email }),
        ...(mobile !== undefined && { mobile }),
        ...(directPhone !== undefined && { directPhone }),
        ...(jobTitle !== undefined && { jobTitle }),
        ...(department !== undefined && { department }),
        ...(linkedIn !== undefined && { linkedIn }),
        ...(photoUrl !== undefined && { photoUrl }),
        ...(isPrimaryContact !== undefined && { isPrimaryContact }),
        ...(isDecisionMaker !== undefined && { isDecisionMaker }),
        ...(status && { status }),
        ...(lastContactedAt !== undefined && { lastContactedAt }),
        ...(companyId !== undefined && { companyId }),
      },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            website: true,
            industry: true,
            city: true,
            status: true,
            deals: {
              select: {
                id: true,
                title: true,
                value: true,
                stage: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        activities: {
          orderBy: {
            createdAt: "desc",
          },
          take: 20,
        },
        notes: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    return NextResponse.json(contact);
  } catch (error) {
    console.error("Error updating contact:", error);
    return NextResponse.json(
      { error: "Failed to update contact" },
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
    await prisma.contact.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting contact:", error);
    return NextResponse.json(
      { error: "Failed to delete contact" },
      { status: 500 }
    );
  }
}
