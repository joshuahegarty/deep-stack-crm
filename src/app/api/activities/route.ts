import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recomputeCompanyStatus } from "@/lib/company-status";
import { pushActivityToCalendar } from "@/lib/google-calendar";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const contactId = searchParams.get("contactId");
    const companyId = searchParams.get("companyId");
    const dealId = searchParams.get("dealId");

    const activities = await prisma.activity.findMany({
      where: {
        ...(contactId && { contactId }),
        ...(companyId && { companyId }),
        ...(dealId && { dealId }),
      },
      include: {
        owner: true,
        contact: true,
        company: true,
        deal: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(activities);
  } catch (error) {
    console.error("Error fetching activities:", error);
    return NextResponse.json(
      { error: "Failed to fetch activities" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      type,
      subject,
      description,
      ownerId,
      dueDate,
      contactId,
      companyId,
      dealId,
    } = body;

    if (!type || !subject || !ownerId) {
      return NextResponse.json(
        { error: "Missing required fields: type, subject, ownerId" },
        { status: 400 }
      );
    }

    const activity = await prisma.activity.create({
      data: {
        type,
        subject,
        description,
        ownerId,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        contactId,
        companyId,
        dealId,
      },
      include: {
        owner: true,
        contact: true,
        company: true,
        deal: true,
      },
    });

    // If this was a CALL, recompute the company's status — a freshly
    // contacted suspect should roll up to prospect automatically.
    if (type === "CALL") {
      const targetCompanyId =
        companyId ||
        activity.company?.id ||
        activity.contact?.companyId ||
        activity.deal?.companyId ||
        null;
      if (targetCompanyId) {
        try {
          await recomputeCompanyStatus(targetCompanyId);
        } catch (err) {
          console.error("Failed to recompute company status:", err);
        }
      }
    }

    // Auto-push to Google Calendar if the user has it connected and
    // the activity has a date (fire-and-forget — don't block the response)
    if (dueDate) {
      pushActivityToCalendar(ownerId, activity.id).catch((err) =>
        console.error("[google-calendar] Auto-push failed:", err)
      );
    }

    return NextResponse.json(activity, { status: 201 });
  } catch (error) {
    console.error("Error creating activity:", error);
    return NextResponse.json(
      { error: "Failed to create activity" },
      { status: 500 }
    );
  }
}
