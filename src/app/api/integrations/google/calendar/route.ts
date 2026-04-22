import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import {
  pushActivityToCalendar,
  pullCalendarEvents,
  findNextFreeSlot,
} from "@/lib/google-calendar";

/**
 * POST /api/integrations/google/calendar
 * Actions: push (activity → GCal), pull (GCal → CRM), free-slot.
 */
export async function POST(request: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const body = await request.json();
  const { action, activityId } = body;

  if (action === "push") {
    if (!activityId) {
      return NextResponse.json({ error: "activityId required" }, { status: 400 });
    }
    const eventId = await pushActivityToCalendar(user.id, activityId);
    return NextResponse.json({ eventId });
  }

  if (action === "pull") {
    const created = await pullCalendarEvents(user.id);
    return NextResponse.json({ imported: created });
  }

  if (action === "free-slot") {
    const slot = await findNextFreeSlot(user.id);
    return NextResponse.json({ slot });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
