import { google, calendar_v3 } from "googleapis";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedClient } from "@/lib/google";

/**
 * Push a CRM activity (MEETING, CALL, TASK, etc.) to Google Calendar.
 * Creates a new event or updates an existing one if already synced.
 * Returns the Google Calendar eventId.
 */
export async function pushActivityToCalendar(
  userId: string,
  activityId: string
): Promise<string | null> {
  const auth = await getAuthenticatedClient(userId);
  if (!auth) return null;

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      contact: { select: { firstName: true, lastName: true, email: true } },
      company: { select: { name: true } },
      deal: { select: { title: true } },
    },
  });
  if (!activity || !activity.dueDate) return null;

  const calendar = google.calendar({ version: "v3", auth });

  // Build event body
  const startTime = new Date(activity.dueDate);
  const endTime = new Date(startTime.getTime() + 30 * 60 * 1000); // default 30 min

  const description = [
    activity.description || "",
    activity.company ? `Company: ${activity.company.name}` : "",
    activity.contact
      ? `Contact: ${activity.contact.firstName} ${activity.contact.lastName}`
      : "",
    activity.deal ? `Deal: ${activity.deal.title}` : "",
    `\n— Synced from Deep CRM`,
  ]
    .filter(Boolean)
    .join("\n");

  const eventBody: calendar_v3.Schema$Event = {
    summary: `[${activity.type}] ${activity.subject}`,
    description,
    start: { dateTime: startTime.toISOString() },
    end: { dateTime: endTime.toISOString() },
    reminders: { useDefault: true },
  };

  // Add contact email as attendee if available
  if (activity.contact?.email) {
    eventBody.attendees = [{ email: activity.contact.email }];
  }

  try {
    let eventId = activity.googleCalendarEventId;

    if (eventId) {
      // Update existing
      await calendar.events.update({
        calendarId: "primary",
        eventId,
        requestBody: eventBody,
      });
    } else {
      // Create new
      const res = await calendar.events.insert({
        calendarId: "primary",
        requestBody: eventBody,
      });
      eventId = res.data.id ?? null;
    }

    if (eventId) {
      await prisma.activity.update({
        where: { id: activityId },
        data: {
          googleCalendarEventId: eventId,
          googleCalendarSynced: true,
        },
      });
    }

    return eventId;
  } catch (err) {
    console.error("[google-calendar] Failed to push event:", err);
    return null;
  }
}

/**
 * Pull events from Google Calendar and create CRM activities for any
 * that don't already exist. Looks at the next 14 days + last 7 days.
 * Matches by googleCalendarEventId to avoid duplicates.
 */
export async function pullCalendarEvents(userId: string): Promise<number> {
  const auth = await getAuthenticatedClient(userId);
  if (!auth) return 0;

  const calendar = google.calendar({ version: "v3", auth });

  const now = new Date();
  const timeMin = new Date(now.getTime() - 7 * 86400000).toISOString();
  const timeMax = new Date(now.getTime() + 14 * 86400000).toISOString();

  try {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin,
      timeMax,
      maxResults: 100,
      singleEvents: true,
      orderBy: "startTime",
    });

    const events = res.data.items || [];
    let created = 0;

    for (const event of events) {
      if (!event.id || !event.summary) continue;

      // Skip events already synced from CRM (they have the prefix)
      if (event.summary.startsWith("[")) continue;

      // Skip if we already have this event
      const existing = await prisma.activity.findFirst({
        where: {
          googleCalendarEventId: event.id,
          ownerId: userId,
        },
      });
      if (existing) continue;

      // Determine the event time
      const startStr =
        event.start?.dateTime || event.start?.date;
      if (!startStr) continue;
      const dueDate = new Date(startStr);

      // Create a MEETING activity
      await prisma.activity.create({
        data: {
          type: "MEETING",
          subject: event.summary,
          description: event.description
            ? `${event.description}\n\n— Imported from Google Calendar`
            : "Imported from Google Calendar",
          dueDate,
          ownerId: userId,
          googleCalendarEventId: event.id,
          googleCalendarSynced: true,
        },
      });
      created++;
    }

    return created;
  } catch (err) {
    console.error("[google-calendar] Failed to pull events:", err);
    return 0;
  }
}

/**
 * Find the next free 30-minute slot in a user's Google Calendar.
 * Looks at the next 5 working days (Mon–Fri) between 09:00 and 17:00.
 */
export async function findNextFreeSlot(
  userId: string
): Promise<{ start: Date; end: Date } | null> {
  const auth = await getAuthenticatedClient(userId);
  if (!auth) return null;

  const calendar = google.calendar({ version: "v3", auth });

  const now = new Date();
  const timeMin = now.toISOString();
  // Look 7 days ahead to find 5 working days
  const timeMax = new Date(now.getTime() + 7 * 86400000).toISOString();

  try {
    const res = await calendar.freebusy.query({
      requestBody: {
        timeMin,
        timeMax,
        items: [{ id: "primary" }],
      },
    });

    const busy =
      res.data.calendars?.primary?.busy?.map((b) => ({
        start: new Date(b.start!),
        end: new Date(b.end!),
      })) || [];

    // Scan 30-minute slots across working hours
    const slotDuration = 30 * 60 * 1000;
    const candidate = new Date(now);
    // Round up to next 30-min boundary
    candidate.setMinutes(Math.ceil(candidate.getMinutes() / 30) * 30, 0, 0);

    for (let day = 0; day < 7; day++) {
      const check = new Date(candidate.getTime() + day * 86400000);
      const dayOfWeek = check.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends

      for (let hour = 9; hour < 17; hour++) {
        for (const mins of [0, 30]) {
          const slotStart = new Date(check);
          slotStart.setHours(hour, mins, 0, 0);
          if (slotStart <= now) continue;

          const slotEnd = new Date(slotStart.getTime() + slotDuration);

          const conflicts = busy.some(
            (b) => b.start < slotEnd && b.end > slotStart
          );
          if (!conflicts) {
            return { start: slotStart, end: slotEnd };
          }
        }
      }
    }

    return null;
  } catch (err) {
    console.error("[google-calendar] Failed to find free slot:", err);
    return null;
  }
}
