import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedClient } from "@/lib/google";

/**
 * Sync recent Gmail messages for a user. Matches sender/recipient emails
 * against CRM contacts and auto-creates EMAIL activities.
 *
 * Uses Gmail history API for incremental sync when a historyId is stored,
 * otherwise does a full initial sync of the last 50 messages.
 */
export async function syncGmail(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      gmailSyncEnabled: true,
      gmailHistoryId: true,
      gmailLastSyncAt: true,
      googleEmail: true,
    },
  });

  if (!user?.gmailSyncEnabled) return 0;

  const auth = await getAuthenticatedClient(userId);
  if (!auth) return 0;

  const gmail = google.gmail({ version: "v1", auth });

  // Get all contact emails in the CRM for matching
  const contacts = await prisma.contact.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true, companyId: true },
  });
  const contactByEmail = new Map(
    contacts
      .filter((c) => c.email)
      .map((c) => [c.email!.toLowerCase(), c])
  );

  // Also match company emails
  const companies = await prisma.company.findMany({
    where: { mainEmail: { not: null } },
    select: { id: true, mainEmail: true },
  });
  const companyByEmail = new Map(
    companies
      .filter((c) => c.mainEmail)
      .map((c) => [c.mainEmail!.toLowerCase(), c])
  );

  let messageIds: string[] = [];

  try {
    if (user.gmailHistoryId) {
      // Incremental sync using history
      try {
        const historyRes = await gmail.users.history.list({
          userId: "me",
          startHistoryId: user.gmailHistoryId,
          historyTypes: ["messageAdded"],
          maxResults: 100,
        });

        const histories = historyRes.data.history || [];
        for (const h of histories) {
          for (const msg of h.messagesAdded || []) {
            if (msg.message?.id) messageIds.push(msg.message.id);
          }
        }

        // Update historyId for next sync
        if (historyRes.data.historyId) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              gmailHistoryId: historyRes.data.historyId,
              gmailLastSyncAt: new Date(),
            },
          });
        }
      } catch (err: unknown) {
        // History ID expired — fall back to full sync
        const gErr = err as { code?: number };
        if (gErr.code === 404) {
          console.log("[gmail-sync] History expired, doing full sync");
          messageIds = await getRecentMessageIds(gmail, 50);
        } else {
          throw err;
        }
      }
    } else {
      // Initial sync — grab last 50 messages
      messageIds = await getRecentMessageIds(gmail, 50);
    }

    let created = 0;

    for (const msgId of messageIds) {
      try {
        const msgRes = await gmail.users.messages.get({
          userId: "me",
          id: msgId,
          format: "metadata",
          metadataHeaders: ["From", "To", "Subject", "Date"],
        });

        const headers = msgRes.data.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";

        const from = getHeader("From");
        const to = getHeader("To");
        const subject = getHeader("Subject");
        const dateStr = getHeader("Date");
        const gmailMsgId = msgRes.data.id;

        if (!gmailMsgId || !subject) continue;

        // Skip if we already logged this message
        const alreadyLogged = await prisma.activity.findFirst({
          where: {
            ownerId: userId,
            type: "EMAIL",
            description: { contains: `gmail:${gmailMsgId}` },
          },
        });
        if (alreadyLogged) continue;

        // Extract email addresses from From/To
        const fromEmail = extractEmail(from);
        const toEmails = to.split(",").map(extractEmail).filter(Boolean);
        const allEmails = [fromEmail, ...toEmails].filter(Boolean);

        // Check if any email matches a CRM contact or company
        let matchedContactId: string | null = null;
        let matchedCompanyId: string | null = null;
        let matchedName = "";

        for (const email of allEmails) {
          if (!email) continue;
          const lower = email.toLowerCase();

          // Skip the user's own Google email
          if (lower === user.googleEmail?.toLowerCase()) continue;

          const contact = contactByEmail.get(lower);
          if (contact) {
            matchedContactId = contact.id;
            matchedCompanyId = contact.companyId;
            matchedName = lower;
            break;
          }

          const company = companyByEmail.get(lower);
          if (company) {
            matchedCompanyId = company.id;
            matchedName = lower;
            break;
          }
        }

        // Only log emails that match someone in the CRM
        if (!matchedContactId && !matchedCompanyId) continue;

        const isInbound = fromEmail?.toLowerCase() !== user.googleEmail?.toLowerCase();
        const dueDate = dateStr ? new Date(dateStr) : new Date();

        await prisma.activity.create({
          data: {
            type: "EMAIL",
            subject: `${isInbound ? "Received" : "Sent"}: ${subject}`,
            description: [
              `From: ${from}`,
              `To: ${to}`,
              `\ngmail:${gmailMsgId}`,
              `\n— Auto-logged from Gmail`,
            ].join("\n"),
            dueDate: isNaN(dueDate.getTime()) ? new Date() : dueDate,
            ownerId: userId,
            contactId: matchedContactId,
            companyId: matchedCompanyId,
          },
        });
        created++;
      } catch (err) {
        console.error(`[gmail-sync] Failed to process message ${msgId}:`, err);
      }
    }

    // Store historyId if this was a first sync
    if (!user.gmailHistoryId) {
      const profileRes = await gmail.users.getProfile({ userId: "me" });
      if (profileRes.data.historyId) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            gmailHistoryId: profileRes.data.historyId,
            gmailLastSyncAt: new Date(),
          },
        });
      }
    }

    return created;
  } catch (err) {
    console.error("[gmail-sync] Sync failed:", err);
    return 0;
  }
}

/**
 * Extract a plain email address from a "Name <email>" string.
 */
function extractEmail(str: string): string | null {
  const match = str.match(/<([^>]+)>/) || str.match(/([^\s,]+@[^\s,]+)/);
  return match ? match[1].trim() : null;
}

/**
 * Get the IDs of the N most recent messages.
 */
async function getRecentMessageIds(
  gmail: ReturnType<typeof google.gmail>,
  count: number
): Promise<string[]> {
  const res = await gmail.users.messages.list({
    userId: "me",
    maxResults: count,
  });
  return (res.data.messages || []).map((m) => m.id!).filter(Boolean);
}
