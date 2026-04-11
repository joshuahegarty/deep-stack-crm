/**
 * Sales Room helpers — slug generation, heat scoring, and shared types.
 *
 * Heat score is computed from a 7-day rolling window of events, weighted by
 * event type. A room is considered:
 *   - Cold (red)   : score < 20  OR  no activity in the last 5 days
 *   - Warm (amber) : 20 ≤ score < 60
 *   - Hot  (green) : score ≥ 60
 *
 * The score caps at 100 so the UI rendering (bar, badge) stays stable.
 */

import { prisma } from "@/lib/prisma";
import { SalesRoomEventType } from "@/generated/prisma/enums";

const EVENT_WEIGHTS: Record<SalesRoomEventType, number> = {
  ROOM_OPENED: 5,
  BLOCK_VIEWED: 2,
  DOC_DOWNLOADED: 10,
  VIDEO_STARTED: 4,
  VIDEO_PROGRESS: 3,
  VIDEO_COMPLETED: 12,
  RATE_CARD_VIEWED: 15,
  TRANSCRIPT_VIEWED: 6,
  MAP_ITEM_TOGGLED: 8,
  CTA_CLICKED: 10,
  COMMENT_ADDED: 12,
  ROOM_FORWARDED: 20,
  VISITOR_IDENTIFIED: 8,
};

const HEAT_WINDOW_DAYS = 7;
const COOLING_THRESHOLD_DAYS = 5;

export type HeatStatus = "cold" | "warm" | "hot";

export function heatStatusFromScore(
  score: number,
  lastActivityAt: Date | null
): HeatStatus {
  if (lastActivityAt) {
    const daysSinceLastActivity =
      (Date.now() - lastActivityAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceLastActivity > COOLING_THRESHOLD_DAYS) return "cold";
  }
  if (score < 20) return "cold";
  if (score < 60) return "warm";
  return "hot";
}

/**
 * Recompute the heat score for a single room based on its recent events.
 * Called whenever a new event is logged. Also updates lastActivityAt.
 */
export async function recomputeHeatScore(roomId: string): Promise<void> {
  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - HEAT_WINDOW_DAYS);

  const events = await prisma.salesRoomEvent.findMany({
    where: { roomId, createdAt: { gte: windowStart } },
    select: { type: true, createdAt: true },
  });

  if (events.length === 0) {
    await prisma.salesRoom.update({
      where: { id: roomId },
      data: { heatScore: 0 },
    });
    return;
  }

  // Sum the weighted events, capped at 100. A freshly-active room with lots
  // of recent activity can score higher than an older room with the same
  // raw event count, thanks to the 7-day window.
  let score = 0;
  let latest = events[0].createdAt;
  for (const e of events) {
    score += EVENT_WEIGHTS[e.type] || 1;
    if (e.createdAt > latest) latest = e.createdAt;
  }
  score = Math.min(100, score);

  await prisma.salesRoom.update({
    where: { id: roomId },
    data: { heatScore: score, lastActivityAt: latest },
  });
}

/**
 * Generate a URL-safe random slug for a new room. Format: <word>-<word>-<4 hex>.
 * Short enough to type, long enough to not collide in practice.
 */
export function generateRoomSlug(seed?: string): string {
  const adjectives = [
    "swift", "bright", "clever", "bold", "keen", "prime", "crisp", "warm",
    "quick", "sharp", "smart", "solid", "fresh", "clear", "quiet",
  ];
  const nouns = [
    "deal", "room", "deck", "meet", "pitch", "close", "lead", "call",
    "sync", "run", "path", "pact", "play", "win",
  ];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const hex = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, "0");
  void seed;
  return `${adj}-${noun}-${hex}`;
}
