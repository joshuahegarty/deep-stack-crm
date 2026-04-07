import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const contactId = searchParams.get("contactId");
    const companyId = searchParams.get("companyId");
    const dealId = searchParams.get("dealId");

    const notes = await prisma.note.findMany({
      where: {
        ...(contactId && { contactId }),
        ...(companyId && { companyId }),
        ...(dealId && { dealId }),
      },
      include: {
        author: true,
        contact: true,
        company: true,
        deal: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(notes);
  } catch (error) {
    console.error("Error fetching notes:", error);
    return NextResponse.json(
      { error: "Failed to fetch notes" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content, authorId, contactId, companyId, dealId } = body;

    if (!content || !authorId) {
      return NextResponse.json(
        { error: "Missing required fields: content, authorId" },
        { status: 400 }
      );
    }

    const note = await prisma.note.create({
      data: {
        content,
        authorId,
        contactId,
        companyId,
        dealId,
      },
      include: {
        author: true,
        contact: true,
        company: true,
        deal: true,
      },
    });

    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    console.error("Error creating note:", error);
    return NextResponse.json(
      { error: "Failed to create note" },
      { status: 500 }
    );
  }
}
