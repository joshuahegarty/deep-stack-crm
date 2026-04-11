"use client";

/**
 * Sales room detail page (seller-side).
 *
 * Shows everything Ross needs to see about a single room:
 *   - Header with title, heat, status controls, and buyer link actions
 *   - Visitor list with last-seen and visit counts
 *   - Per-block engagement (how many views each block has had)
 *   - Recent activity timeline
 *   - Mutual action plan checklist with inline toggle
 *
 * Editing of blocks themselves (reordering, updating, adding after creation)
 * is scoped out of phase 1 — this page is read-mostly, with light edits for
 * status, title, and MAP items. Later phases will flesh out inline editing.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import {
  ChevronLeft,
  ExternalLink,
  Copy,
  Check,
  Users,
  Clock,
  Activity,
  DoorOpen,
  Eye,
  FileText,
  Video,
  DollarSign,
  ScrollText,
  ListChecks,
  Sparkles,
  Pencil,
  X as XIcon,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

type HeatStatus = "cold" | "warm" | "hot";
type RoomStatus = "DRAFT" | "ACTIVE" | "WON" | "LOST" | "ARCHIVED";

interface Block {
  id: string;
  type: string;
  title: string;
  order: number;
}

interface MapItem {
  id: string;
  title: string;
  description: string | null;
  ownerSide: "SELLER" | "BUYER";
  dueDate: string | null;
  isDone: boolean;
  doneAt: string | null;
  order: number;
}

interface Visitor {
  id: string;
  email: string | null;
  name: string | null;
  jobTitle: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  visitCount: number;
}

interface RoomEvent {
  id: string;
  type: string;
  blockId: string | null;
  createdAt: string;
  visitor: { id: string; email: string | null; name: string | null } | null;
}

interface Room {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  status: RoomStatus;
  heatScore: number;
  heatStatus: HeatStatus;
  lastActivityAt: string | null;
  createdAt: string;
  deal: { id: string; title: string } | null;
  company: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
  blocks: Block[];
  mapItems: MapItem[];
  visitors: Visitor[];
  recentEvents: RoomEvent[];
  _count: { events: number };
}

const BLOCK_ICON: Record<string, React.ReactNode> = {
  WELCOME: <Sparkles className="w-4 h-4" />,
  DOCUMENT: <FileText className="w-4 h-4" />,
  VIDEO: <Video className="w-4 h-4" />,
  RATE_CARD: <DollarSign className="w-4 h-4" />,
  TRANSCRIPT: <ScrollText className="w-4 h-4" />,
  NEXT_STEPS: <ListChecks className="w-4 h-4" />,
  CUSTOM: <FileText className="w-4 h-4" />,
};

const EVENT_LABELS: Record<string, string> = {
  ROOM_OPENED: "Opened room",
  VISITOR_IDENTIFIED: "Identified themselves",
  BLOCK_VIEWED: "Viewed block",
  DOC_DOWNLOADED: "Downloaded doc",
  VIDEO_STARTED: "Started video",
  VIDEO_PROGRESS: "Watched video",
  VIDEO_COMPLETED: "Finished video",
  RATE_CARD_VIEWED: "Viewed rate card",
  TRANSCRIPT_VIEWED: "Viewed transcript",
  CTA_CLICKED: "Clicked CTA",
  COMMENT_ADDED: "Commented",
  MAP_ITEM_TOGGLED: "Updated next step",
  ROOM_FORWARDED: "Forwarded room",
};

export default function SalesRoomDetailPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.id as string;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);

  const fetchRoom = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`);
      if (!res.ok) throw new Error("Failed to load room");
      const data = await res.json();
      setRoom(data);
      setTitleInput(data.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load room");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const blockViews = useMemo(() => {
    if (!room) return new Map<string, number>();
    const counts = new Map<string, number>();
    for (const ev of room.recentEvents) {
      if (ev.type === "BLOCK_VIEWED" && ev.blockId) {
        counts.set(ev.blockId, (counts.get(ev.blockId) || 0) + 1);
      }
    }
    return counts;
  }, [room]);

  const copyLink = async () => {
    if (!room) return;
    const url = `${window.location.origin}/r/${room.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const updateStatus = async (status: RoomStatus) => {
    if (!room) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setRoom((prev) => (prev ? { ...prev, status } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const saveTitle = async () => {
    if (!room) return;
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === room.title) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setRoom((prev) => (prev ? { ...prev, title: trimmed } : prev));
      setEditingTitle(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save title");
    } finally {
      setSavingTitle(false);
    }
  };

  const heatBadge = (status: HeatStatus) => {
    if (status === "hot") return "bg-green-100 text-green-800 border-green-300";
    if (status === "warm") return "bg-amber-100 text-amber-800 border-amber-300";
    return "bg-red-100 text-red-800 border-red-300";
  };

  const statusBadge = (status: RoomStatus) => {
    switch (status) {
      case "ACTIVE":
        return "bg-indigo-100 text-indigo-800 border-indigo-300";
      case "WON":
        return "bg-green-100 text-green-800 border-green-300";
      case "LOST":
        return "bg-red-100 text-red-800 border-red-300";
      case "ARCHIVED":
        return "bg-slate-100 text-slate-600 border-slate-300";
      case "DRAFT":
      default:
        return "bg-amber-100 text-amber-800 border-amber-300";
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Sales Room" />
        <div className="p-8 text-slate-400">Loading…</div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div>
        <PageHeader title="Sales Room" />
        <div className="p-8">
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-700">
            {error || "Room not found"}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={
          editingTitle ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveTitle();
                  if (e.key === "Escape") setEditingTitle(false);
                }}
                autoFocus
                disabled={savingTitle}
                className="text-3xl font-bold text-slate-900 bg-white border-2 border-indigo-400 rounded-lg px-3 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 min-w-[320px]"
              />
              <button
                onClick={saveTitle}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-60"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => setEditingTitle(false)}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 disabled:opacity-60"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingTitle(true)}
              className="group flex items-center gap-2 text-left"
            >
              <h1 className="text-3xl font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                {room.title}
              </h1>
              <Pencil className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )
        }
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={copyLink}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-green-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copy buyer link
                </>
              )}
            </button>
            <a
              href={`/r/${room.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
            >
              <ExternalLink className="w-4 h-4" /> Open room
            </a>
          </div>
        }
      />

      <div className="p-8">
        <button
          onClick={() => router.push("/sales-rooms")}
          className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to sales rooms
        </button>

        {/* Context row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1">
              Deal &amp; company
            </div>
            <div className="text-sm text-slate-900 font-semibold">
              {room.company?.name || "—"}
            </div>
            {room.deal && (
              <Link
                href={`/deals/${room.deal.id}`}
                className="text-xs text-indigo-600 hover:text-indigo-700"
              >
                {room.deal.title} →
              </Link>
            )}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1">
              Heat
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${heatBadge(
                  room.heatStatus
                )}`}
              >
                {room.heatStatus}
              </span>
              <span className="text-lg font-bold text-slate-900">{room.heatScore}</span>
              <span className="text-xs text-slate-500">/ 100</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {room.lastActivityAt
                ? `Last active ${formatDistanceToNow(new Date(room.lastActivityAt), {
                    addSuffix: true,
                  })}`
                : "Not opened yet"}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Status
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["DRAFT", "ACTIVE", "WON", "LOST"] as RoomStatus[]).map((s) => (
                <button
                  key={s}
                  onClick={() => updateStatus(s)}
                  disabled={updatingStatus || room.status === s}
                  className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border transition-colors ${
                    room.status === s
                      ? statusBadge(s)
                      : "bg-white text-slate-500 border-slate-300 hover:border-slate-400"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: visitors + blocks */}
          <div className="lg:col-span-2 space-y-6">
            {/* Visitors */}
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-500" />
                  Visitors ({room.visitors.length})
                </h2>
              </div>
              {room.visitors.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No visitors yet. Share the buyer link to start tracking engagement.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {room.visitors.map((v) => (
                    <li key={v.id} className="px-4 py-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {v.name || v.email || "Anonymous visitor"}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {v.email && v.name ? v.email : ""}
                          {v.jobTitle ? ` · ${v.jobTitle}` : ""}
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-500 flex-shrink-0 ml-4">
                        <div>{v.visitCount} visit{v.visitCount === 1 ? "" : "s"}</div>
                        <div>
                          {formatDistanceToNow(new Date(v.lastSeenAt), { addSuffix: true })}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Blocks + engagement */}
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-slate-500" />
                  Blocks ({room.blocks.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Views counted from the last 100 events
                </span>
              </div>
              {room.blocks.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">No blocks yet.</div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {room.blocks.map((b) => (
                    <li key={b.id} className="px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                          {BLOCK_ICON[b.type] || <FileText className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {b.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {b.type.replace(/_/g, " ").toLowerCase()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-500 flex-shrink-0 ml-4">
                        <Eye className="w-3.5 h-3.5" />
                        <span className="font-semibold">{blockViews.get(b.id) || 0}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: activity timeline */}
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-slate-500" />
                  Activity
                </h2>
                <span className="text-xs text-slate-500">
                  {room._count.events} total
                </span>
              </div>
              {room.recentEvents.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No activity yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                  {room.recentEvents.map((ev) => (
                    <li key={ev.id} className="px-4 py-3">
                      <div className="text-sm text-slate-900">
                        {EVENT_LABELS[ev.type] || ev.type}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {format(new Date(ev.createdAt), "d MMM HH:mm")}
                        {ev.visitor && (
                          <>
                            {" · "}
                            {ev.visitor.name || ev.visitor.email || "anon"}
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
